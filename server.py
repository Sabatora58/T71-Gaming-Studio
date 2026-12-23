"""T71 Gaming Studio ローカルサーバー。

 - 画面(index.html / js / css)を http://127.0.0.1:<port>/ で配信する
 - ブラウザと Qudelix-T71 のベンダー HID インターフェースを仲介する(/api/hid/*)

Python 標準ライブラリだけで動く。Windows 専用(HID へのアクセスに Win32 API を使う)。
外部からは接続できない(127.0.0.1 のみで待ち受け、他サイトからの要求は拒否する)。
"""
from __future__ import annotations

import argparse
import ctypes
import ctypes.wintypes as wt
import json
import os
import queue
import select
import shutil
import subprocess
import sys
import threading
import traceback  # noqa: F401  更新で EXE を入れ替えたあとは未読み込みの標準モジュールを読めなくなるため、エラー表示用に先に読み込んでおく
import urllib.parse
import urllib.request
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import updater

# EXE(PyInstaller)として動くときは、画面のファイルは展開先(sys._MEIPASS)にある
FROZEN = getattr(sys, "frozen", False)
ROOT = getattr(sys, "_MEIPASS", None) or os.path.dirname(os.path.abspath(__file__))
if sys.stdout is None:                   # ウィンドウなしの EXE では標準出力が無い
    sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")
VENDOR_ID = 0x1FC9                      # NXP(T71 のマイコン)
USAGE_PAGE = 0xFF00                     # ベンダー定義(設定用インターフェース)
# 公式ツールが T71 として扱う製品 ID(USB モードごとに変わる)
PRODUCT_IDS = frozenset([0x7300, 0x7301, 0x7302, 0x7310, 0x7311, 0x7312, 0x7330, 0x7331, 0x7332, 0x7400, 0x7401,
                         0x7100, 0x7101, 0x7102, 0x7110, 0x7111, 0x7112, 0x7130, 0x7131, 0x7132, 0x7200, 0x7201])
REPORT_OUT = 2
STATIC_DIRS = ("js", "css", "assets")
STATIC_FILES = ("index.html", "favicon.ico")

# ---------------------------------------------------------------- Win32 HID
if sys.platform == "win32":
    k32 = ctypes.WinDLL("kernel32", use_last_error=True)
    hidll = ctypes.WinDLL("hid", use_last_error=True)
    setupapi = ctypes.WinDLL("setupapi", use_last_error=True)

    GENERIC_READ, GENERIC_WRITE = 0x80000000, 0x40000000
    FILE_SHARE_RW, OPEN_EXISTING = 0x3, 3
    DIGCF_PRESENT, DIGCF_DEVICEINTERFACE = 0x2, 0x10
    INVALID_HANDLE = wt.HANDLE(-1).value

    class GUID(ctypes.Structure):
        _fields_ = [("d1", wt.DWORD), ("d2", wt.WORD), ("d3", wt.WORD), ("d4", ctypes.c_ubyte * 8)]

    class SP_DEVICE_INTERFACE_DATA(ctypes.Structure):
        _fields_ = [("cbSize", wt.DWORD), ("guid", GUID), ("flags", wt.DWORD), ("reserved", ctypes.c_void_p)]

    class HIDD_ATTRIBUTES(ctypes.Structure):
        _fields_ = [("Size", wt.ULONG), ("VendorID", wt.USHORT), ("ProductID", wt.USHORT), ("VersionNumber", wt.USHORT)]

    class HIDP_CAPS(ctypes.Structure):
        _fields_ = [("Usage", wt.USHORT), ("UsagePage", wt.USHORT), ("InputReportByteLength", wt.USHORT),
                    ("OutputReportByteLength", wt.USHORT), ("FeatureReportByteLength", wt.USHORT),
                    ("Reserved", wt.USHORT * 17), ("Counts", wt.USHORT * 10)]

    k32.CreateFileW.restype = wt.HANDLE
    k32.CreateFileW.argtypes = [wt.LPCWSTR, wt.DWORD, wt.DWORD, ctypes.c_void_p, wt.DWORD, wt.DWORD, wt.HANDLE]
    k32.ReadFile.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.DWORD, ctypes.POINTER(wt.DWORD), ctypes.c_void_p]
    k32.WriteFile.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.DWORD, ctypes.POINTER(wt.DWORD), ctypes.c_void_p]
    k32.CloseHandle.argtypes = [wt.HANDLE]
    k32.CancelIoEx.argtypes = [wt.HANDLE, ctypes.c_void_p]
    setupapi.SetupDiGetClassDevsW.restype = wt.HANDLE
    setupapi.SetupDiGetClassDevsW.argtypes = [ctypes.POINTER(GUID), wt.LPCWSTR, wt.HWND, wt.DWORD]
    setupapi.SetupDiEnumDeviceInterfaces.argtypes = [wt.HANDLE, ctypes.c_void_p, ctypes.POINTER(GUID), wt.DWORD,
                                                     ctypes.POINTER(SP_DEVICE_INTERFACE_DATA)]
    setupapi.SetupDiGetDeviceInterfaceDetailW.argtypes = [wt.HANDLE, ctypes.POINTER(SP_DEVICE_INTERFACE_DATA),
                                                          ctypes.c_void_p, wt.DWORD, ctypes.POINTER(wt.DWORD), ctypes.c_void_p]
    setupapi.SetupDiDestroyDeviceInfoList.argtypes = [wt.HANDLE]
    hidll.HidD_GetAttributes.argtypes = [wt.HANDLE, ctypes.POINTER(HIDD_ATTRIBUTES)]
    hidll.HidD_GetPreparsedData.argtypes = [wt.HANDLE, ctypes.POINTER(ctypes.c_void_p)]
    hidll.HidD_FreePreparsedData.argtypes = [ctypes.c_void_p]
    hidll.HidP_GetCaps.argtypes = [ctypes.c_void_p, ctypes.POINTER(HIDP_CAPS)]
    hidll.HidD_GetProductString.argtypes = [wt.HANDLE, ctypes.c_void_p, wt.ULONG]


class HidError(Exception):
    """code は画面側が各言語のメッセージに置き換えるための識別子、detail はその引数。"""

    def __init__(self, code, message, detail=None):
        super().__init__(message)
        self.code, self.detail = code, detail


def _hid_paths():
    guid = GUID()
    hidll.HidD_GetHidGuid(ctypes.byref(guid))
    info = setupapi.SetupDiGetClassDevsW(ctypes.byref(guid), None, None, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE)
    if info == INVALID_HANDLE:
        return
    try:
        index = 0
        while True:
            data = SP_DEVICE_INTERFACE_DATA()
            data.cbSize = ctypes.sizeof(SP_DEVICE_INTERFACE_DATA)
            if not setupapi.SetupDiEnumDeviceInterfaces(info, None, ctypes.byref(guid), index, ctypes.byref(data)):
                break
            index += 1
            need = wt.DWORD()
            setupapi.SetupDiGetDeviceInterfaceDetailW(info, ctypes.byref(data), None, 0, ctypes.byref(need), None)
            buf = ctypes.create_string_buffer(need.value)
            # SP_DEVICE_INTERFACE_DETAIL_DATA_W.cbSize: 64bit では 8、32bit では 6
            ctypes.cast(buf, ctypes.POINTER(wt.DWORD))[0] = 8 if ctypes.sizeof(ctypes.c_void_p) == 8 else 6
            if setupapi.SetupDiGetDeviceInterfaceDetailW(info, ctypes.byref(data), buf, need, None, None):
                yield ctypes.wstring_at(ctypes.addressof(buf) + 4)
    finally:
        setupapi.SetupDiDestroyDeviceInfoList(info)


def _open(path, access):
    h = k32.CreateFileW(path, access, FILE_SHARE_RW, None, OPEN_EXISTING, 0, None)
    return None if h in (None, INVALID_HANDLE) else h


def find_t71():
    """T71 の設定用 HID インターフェースを探す。戻り値: (path, 情報 dict)"""
    for path in _hid_paths():
        if f"vid_{VENDOR_ID:04x}" not in path.lower():
            continue
        h = _open(path, 0)                 # 属性を読むだけならアクセス権は不要
        if h is None:
            continue
        try:
            attr = HIDD_ATTRIBUTES()
            attr.Size = ctypes.sizeof(HIDD_ATTRIBUTES)
            pp = ctypes.c_void_p()
            if not hidll.HidD_GetAttributes(h, ctypes.byref(attr)) or not hidll.HidD_GetPreparsedData(h, ctypes.byref(pp)):
                continue
            caps = HIDP_CAPS()
            hidll.HidP_GetCaps(pp, ctypes.byref(caps))
            hidll.HidD_FreePreparsedData(pp)
            if attr.VendorID != VENDOR_ID or attr.ProductID not in PRODUCT_IDS or caps.UsagePage != USAGE_PAGE:
                continue
            name = ctypes.create_unicode_buffer(128)
            hidll.HidD_GetProductString(h, name, ctypes.sizeof(name))
            return path, {"product": name.value.strip(), "vendorId": attr.VendorID, "productId": attr.ProductID,
                          "inputReportBytes": caps.InputReportByteLength, "outputReportBytes": caps.OutputReportByteLength}
        finally:
            k32.CloseHandle(h)
    return None, None


class HidBridge:
    """T71 を 1 台だけ開き、受信レポートを購読者(ブラウザ)へ配る。"""

    def __init__(self):
        self.lock = threading.RLock()
        self.write_lock = threading.Lock()
        self.info = None
        self.h_read = self.h_write = None
        self.generation = 0
        self.subscribers: set[queue.Queue] = set()

    def state(self):
        with self.lock:
            return {"connected": self.info is not None, **(self.info or {})}

    def open(self):
        with self.lock:
            if self.info is not None:
                return self.state()
            path, info = find_t71()
            if path is None:
                raise HidError("not_found", "Qudelix-T71 が見つかりません。USB で接続されているか確認してください")
            h_read = _open(path, GENERIC_READ | GENERIC_WRITE)
            h_write = _open(path, GENERIC_READ | GENERIC_WRITE)
            if h_read is None or h_write is None:
                for h in (h_read, h_write):
                    if h is not None:
                        k32.CloseHandle(h)
                err = ctypes.get_last_error()
                raise HidError("open_failed", f"T71 を開けませんでした (Windows エラー {err})", err)
            self.h_read, self.h_write, self.info = h_read, h_write, info
            self.generation += 1
            threading.Thread(target=self._reader, args=(h_read, self.generation, info["inputReportBytes"]), daemon=True).start()
            return self.state()

    def _reader(self, handle, generation, size):
        buf = (ctypes.c_ubyte * size)()
        got = wt.DWORD()
        while True:
            if not k32.ReadFile(handle, buf, size, ctypes.byref(got), None):
                break                                    # 抜かれた / close された
            if got.value < 2:
                continue
            raw = bytes(buf[: got.value])
            self._publish({"type": "report", "id": raw[0], "body": raw[1:].hex()})
        with self.lock:
            if generation == self.generation and self.info is not None:
                self._close_locked()
                self._publish({"type": "closed", "reason": "device"})

    def _close_locked(self):
        h_read, h_write = self.h_read, self.h_write
        self.h_read = self.h_write = self.info = None
        self.generation += 1
        if h_read is not None:
            k32.CancelIoEx(h_read, None)                 # 待機中の ReadFile を解除する
            k32.CloseHandle(h_read)
        if h_write is not None:
            k32.CloseHandle(h_write)

    def close(self):
        with self.lock:
            if self.info is not None:
                self._close_locked()

    def send(self, report_id, body):
        if report_id != REPORT_OUT:
            raise HidError("bad_report", "送信できるのは設定用レポート(ID 2)だけです")
        with self.lock:
            handle, info = self.h_write, self.info
        if handle is None:
            raise HidError("not_connected", "T71 と接続されていません")
        size = info["outputReportBytes"]
        if len(body) != size - 1:
            raise HidError("bad_length", f"レポートの長さが違います({len(body)} バイト、正しくは {size - 1} バイト)")
        buf = (ctypes.c_ubyte * size)(report_id, *body)
        done = wt.DWORD()
        with self.write_lock:
            ok = k32.WriteFile(handle, buf, size, ctypes.byref(done), None)
        if not ok:
            err = ctypes.get_last_error()
            raise HidError("write_failed", f"T71 への送信に失敗しました (Windows エラー {err})", err)

    def subscribe(self):
        q: queue.Queue = queue.Queue(maxsize=2000)
        with self.lock:
            self.subscribers.add(q)
        return q

    def unsubscribe(self, q):
        with self.lock:
            self.subscribers.discard(q)

    def _publish(self, msg):
        with self.lock:
            subs = list(self.subscribers)
        for q in subs:
            try:
                q.put_nowait(msg)
            except queue.Full:
                pass


BRIDGE = HidBridge()


# ---------------------------------------------------------------- HTTP
class Handler(SimpleHTTPRequestHandler):
    server_version = "T71Studio/1.0"
    protocol_version = "HTTP/1.1"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def log_message(self, fmt, *args):
        if self.server.verbose:
            super().log_message(fmt, *args)

    # このサーバー自身の画面から来た要求だけを通す(他サイトからの操作と DNS リバインディングを防ぐ)
    def _trusted(self):
        port = self.server.server_address[1]
        hosts = {f"127.0.0.1:{port}", f"localhost:{port}"}
        if self.headers.get("Host", "") not in hosts:
            return False
        origin = self.headers.get("Origin")
        if origin is not None and origin not in {f"http://{h}" for h in hosts}:
            return False
        return self.headers.get("X-T71-Studio") == "1"

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        if not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-store")      # 更新後に古い画面が残らないようにする
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path.startswith("/api/"):
            if not self._trusted():
                return self._json(403, {"error": "この要求は許可されていません", "code": "forbidden"})
            if path == "/api/hid/state":
                return self._json(200, BRIDGE.state())
            if path == "/api/alive":
                return self._alive()
            if path == "/api/update/check":
                # EXE として動いているときだけ、その場で入れ替えられる(python で動かしているときは配布ページを案内する)
                return self._json(200, updater.check(FROZEN))
            if path == "/api/hid/events":
                return self._events()
            return self._json(404, {"error": "not found"})
        if path == "/":
            self.path = "/index.html"
            path = "/index.html"
        # %2e%2e のような符号化で公開フォルダーの外へ出られないよう、復号してから判定する
        parts = [p for p in urllib.parse.unquote(path).split("/") if p]
        allowed = (len(parts) == 1 and parts[0] in STATIC_FILES) or (len(parts) >= 2 and parts[0] in STATIC_DIRS)
        if not allowed or any(p.startswith(".") or "\\" in p or ":" in p for p in parts):
            return self.send_error(404)
        return super().do_GET()

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        if not path.startswith("/api/") or not self._trusted():
            return self._json(403, {"error": "この要求は許可されていません", "code": "forbidden"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 4096:
                return self._json(413, {"error": "要求が大きすぎます"})
            payload = json.loads(self.rfile.read(length) or b"{}")
            if path == "/api/hid/open":
                return self._json(200, BRIDGE.open())
            if path == "/api/hid/close":
                BRIDGE.close()
                return self._json(200, BRIDGE.state())
            if path == "/api/quit":
                self._json(200, {"ok": True})
                threading.Thread(target=self.server.shutdown, daemon=True).start()
                return None
            if path == "/api/update/install":
                # 最新版の EXE を取得して入れ替え、いまのサーバーを止めて新しい EXE を起動する(取得先は updater.REPOS に固定)
                if not FROZEN:
                    return self._json(409, {"error": "EXE として起動しているときだけ更新できます", "code": "not-frozen"})
                try:
                    version = updater.install(sys.executable)
                except updater.UpdateError as e:
                    return self._json(409, {"error": str(e), "code": "update-failed"})
                except OSError as e:
                    return self._json(409, {"error": f"更新を取得できませんでした: {e}", "code": "update-failed"})
                self.server.restart_exe = sys.executable
                try:
                    self._json(200, {"ok": True, "version": version})
                except OSError:
                    pass                 # 更新中に画面が閉じられて返事を送れなくても、新しい版での起動し直しは続ける
                finally:
                    threading.Thread(target=self.server.shutdown, daemon=True).start()
                return None
            if path == "/api/open-sound-settings":
                # Windows の「サウンド」設定を開く(開く先は固定。画面から任意のものは開けない)
                if sys.platform != "win32":
                    return self._json(501, {"error": "Windows 以外では開けません"})
                os.startfile("ms-settings:sound")
                return self._json(200, {"ok": True})
            if path == "/api/hid/send":
                BRIDGE.send(int(payload["id"]), bytes.fromhex(payload["body"]))
                return self._json(200, {"ok": True})
            return self._json(404, {"error": "not found"})
        except HidError as e:
            return self._json(409, {"error": str(e), "code": e.code, "detail": e.detail})
        except (KeyError, ValueError, TypeError) as e:
            return self._json(400, {"error": f"要求の形式が正しくありません: {e}"})

    # 画面が開いているあいだ張りっぱなしにする接続。最後の 1 本が切れてしばらく戻らなければアプリを終了する
    # (タイマーによる定期通信と違い、裏に回ったタブでも途切れない)
    def _alive(self):
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            self.close_connection = True
            self.server.client_opened()
            self._emit({"type": "hello", "autoExit": self.server.auto_exit})
            while True:
                # 相手が閉じるとソケットが「読める」状態になり、読むと空が返る。これで閉じたことをすぐ検知する
                readable, _, _ = select.select([self.connection], [], [], 15)
                if readable:
                    if not self.connection.recv(1024):
                        break
                    continue
                self.wfile.write(b": keep-alive\n\n")
                self.wfile.flush()
        except (BrokenPipeError, ConnectionError, OSError):
            pass
        finally:
            self.server.client_closed()

    def _events(self):
        q = BRIDGE.subscribe()
        try:
            self.send_response(200)
            self.send_header("Content-Type", "text/event-stream; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            self.close_connection = True
            self._emit({"type": "hello", **BRIDGE.state()})
            while True:
                try:
                    msg = q.get(timeout=15)
                except queue.Empty:
                    self.wfile.write(b": keep-alive\n\n")
                    self.wfile.flush()
                    continue
                self._emit(msg)
        except (BrokenPipeError, ConnectionError, OSError):
            pass
        finally:
            BRIDGE.unsubscribe(q)

    def _emit(self, msg):
        self.wfile.write(b"data: " + json.dumps(msg).encode("ascii") + b"\n\n")
        self.wfile.flush()


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False
    verbose = False
    auto_exit = False                    # 画面がすべて閉じられたら終了する
    restart_exe = None                   # 更新後に起動し直す EXE(更新したときだけ入る)
    EXIT_GRACE_S = 8                     # ページの読み直し(言語切り替えなど)を待つ時間

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._clients = 0
        self._clients_lock = threading.Lock()
        self._exit_timer = None

    def arm_initial_exit(self, seconds=90):
        """起動後に画面が一度もつながらなければ終了する(更新後の再起動で、画面が閉じられていた場合など)。"""
        with self._clients_lock:
            self._exit_timer = threading.Timer(seconds, self._exit_if_idle)
            self._exit_timer.daemon = True
            self._exit_timer.start()

    def client_opened(self):
        with self._clients_lock:
            self._clients += 1
            if self._exit_timer:
                self._exit_timer.cancel()
                self._exit_timer = None

    def client_closed(self):
        with self._clients_lock:
            self._clients -= 1
            if self._clients <= 0 and self.auto_exit:
                self._exit_timer = threading.Timer(self.EXIT_GRACE_S, self._exit_if_idle)
                self._exit_timer.daemon = True
                self._exit_timer.start()

    def _exit_if_idle(self):
        with self._clients_lock:
            idle = self._clients <= 0
        if idle:
            self.shutdown()


def already_running(port):
    """そのポートで応答しているのが T71 Gaming Studio 自身かどうかを調べる。"""
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{port}/api/hid/state", headers={"X-T71-Studio": "1"})
        with urllib.request.urlopen(req, timeout=2) as res:
            return "connected" in json.loads(res.read().decode("utf-8"))
    except Exception:
        return False


def find_app_browser():
    """アドレスバーの無い「アプリ表示」で開ける Edge / Chrome の場所を探す。"""
    candidates = []
    for env in ("ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"):
        base = os.environ.get(env)
        if base:
            candidates += [os.path.join(base, "Microsoft", "Edge", "Application", "msedge.exe"),
                           os.path.join(base, "Google", "Chrome", "Application", "chrome.exe")]
    candidates += [shutil.which("msedge"), shutil.which("chrome")]
    return next((c for c in candidates if c and os.path.isfile(c)), None)


def open_ui(url, as_app):
    """画面を開く。as_app のときは専用ウィンドウ(タブやアドレスバーなし)で開き、無理なら通常のブラウザで開く。"""
    if as_app:
        exe = find_app_browser()
        if exe:
            try:
                subprocess.Popen([exe, f"--app={url}", "--window-size=1320,900"], close_fds=True)
                return
            except OSError:
                pass
    webbrowser.open(url)


def restart_updated(exe, port):
    """更新した EXE を同じポートで起動する。画面はいま開いているものを使うので、新しいウィンドウは開かせない。"""
    env = dict(os.environ, T71STUDIO_NO_OPEN="1", PYINSTALLER_RESET_ENVIRONMENT="1")
    for key in [k for k in env if k.startswith("_PYI_") or k == "_MEIPASS2"]:      # 古い EXE の展開先を引き継がせない
        del env[key]
    subprocess.Popen([exe, "--port", str(port)], env=env, close_fds=True, creationflags=getattr(subprocess, "DETACHED_PROCESS", 0))


def fatal(message):
    """起動できないときの通知。ウィンドウなしの EXE ではダイアログで知らせる。"""
    if FROZEN:
        ctypes.windll.user32.MessageBoxW(None, message, "T71 Gaming Studio", 0x10)
        sys.exit(1)
    sys.exit(message)


def main():
    ap = argparse.ArgumentParser(description="T71 Gaming Studio ローカルサーバー")
    ap.add_argument("--port", type=int, default=7171)
    ap.add_argument("--no-browser", action="store_true", help="画面を自動で開かない(開発用。画面を閉じても終了しない)")
    ap.add_argument("--tab", action="store_true", help="専用ウィンドウではなく、通常のブラウザのタブで開く")
    ap.add_argument("--keep-alive", action="store_true", help="画面をすべて閉じても終了しない")
    ap.add_argument("--verbose", action="store_true", help="アクセスログを表示する")
    args = ap.parse_args()
    if sys.platform != "win32":
        fatal("T71 Gaming Studio は Windows 専用です / T71 Gaming Studio runs on Windows only")
    # T71STUDIO_NO_OPEN=1: 画面を開かずに通常どおり動かす(自動テスト用)
    show_ui = not args.no_browser and os.environ.get("T71STUDIO_NO_OPEN") != "1"
    httpd = None
    # 既定のポートが使用中のとき: T71 Gaming Studio がすでに動いていればその画面を開くだけにする。
    # 別のソフトが使っているなら、空いている次のポートで起動する。
    for port in range(args.port, args.port + 10):
        try:
            httpd = Server(("127.0.0.1", port), Handler)
            break
        except OSError:
            if already_running(port):
                url = f"http://127.0.0.1:{port}/"
                print(f"T71 Gaming Studio はすでに起動しています。画面を開きます: {url}")
                if show_ui:
                    open_ui(url, not args.tab)
                return
            print(f"ポート {port} は別のソフトが使用中のため、次のポートを試します")
    if httpd is None:
        fatal(f"ポート {args.port}〜{args.port + 9} がすべて使用中のため起動できません / No free port between {args.port} and {args.port + 9}")
    httpd.verbose = args.verbose
    httpd.auto_exit = not (args.no_browser or args.keep_alive)
    url = f"http://127.0.0.1:{httpd.server_address[1]}/"
    print(f"T71 Gaming Studio を起動しました: {url}")
    print("画面を閉じると自動で終了します" if httpd.auto_exit else "終了するには Ctrl+C を押してください")
    if show_ui:
        threading.Timer(0.4, lambda: open_ui(url, not args.tab)).start()
    if httpd.auto_exit:
        httpd.arm_initial_exit()
    if FROZEN:
        # 前回の更新で残った古い EXE を片付ける。更新直後は古い版がまだ終了処理中で消せないので、少し待ってからもう一度試す
        updater.cleanup(sys.executable)
        t = threading.Timer(20, updater.cleanup, args=(sys.executable,))
        t.daemon = True
        t.start()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        BRIDGE.close()
    if httpd.restart_exe:
        port = httpd.server_address[1]
        httpd.server_close()                                 # ポートを空けてから新しい版を起動する
        restart_updated(httpd.restart_exe, port)


if __name__ == "__main__":
    main()
