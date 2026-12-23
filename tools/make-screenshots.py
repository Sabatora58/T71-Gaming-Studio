"""説明書用の画面写真を撮り直す(docs/screenshots/*.png)。

デモモードの画面を、Edge / Chrome のウィンドウを出さずに撮影する。実機には接続しない。
使い方: python tools/make-screenshots.py
"""
import os
import shutil
import subprocess
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
sys.argv = [sys.argv[0]]
import server  # noqa: E402  (find_app_browser を使う)

PORT = 7209
SHOTS = {
    "home": "#demo&lang=en",
    "equalizer": "#demo&tab=eq&lang=en",
    "fps-profiles": "#demo&tab=fps&lang=en",
    "device-settings": "#demo&tab=settings&lang=en",
    "fps-profiles-ja": "#demo&tab=fps&lang=ja",
    "wizard": "#demo&tab=wizard&lang=en",
    "sound": "#demo&tab=sound&lang=en",
    "home-ja": "#demo&lang=ja",
    "wizard-ja": "#demo&tab=wizard&lang=ja",
}


def main():
    browser = server.find_app_browser()
    if not browser:
        sys.exit("Edge / Chrome が見つかりません")
    env = dict(os.environ, T71STUDIO_NO_OPEN="1")
    srv = subprocess.Popen([sys.executable, "-X", "utf8", os.path.join(ROOT, "server.py"), "--port", str(PORT), "--keep-alive"],
                           env=env, stdout=subprocess.DEVNULL)
    time.sleep(1.5)
    out_dir = os.path.join(ROOT, "docs", "screenshots")
    os.makedirs(out_dir, exist_ok=True)
    try:
        for n, (name, fragment) in enumerate(SHOTS.items()):
            out = os.path.join(out_dir, f"{name}.png")
            profile = os.path.join(os.environ["TEMP"], f"t71studio-shot-{n}-{int(time.time())}")
            before = os.path.getmtime(out) if os.path.exists(out) else 0
            proc = subprocess.Popen([browser, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
                                     f"--user-data-dir={profile}", "--window-size=1320,860", "--virtual-time-budget=5000",
                                     f"--screenshot={out}", f"http://127.0.0.1:{PORT}/{fragment}"],
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            t0 = time.time()
            while time.time() - t0 < 40 and not (os.path.exists(out) and os.path.getmtime(out) > before and proc.poll() is not None):
                time.sleep(0.5)
            if proc.poll() is None:                      # 撮影後も残ることがあるので片付ける
                subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
            print(name, "updated" if os.path.getmtime(out) > before else "NOT UPDATED", os.path.getsize(out))
            shutil.rmtree(profile, ignore_errors=True)
    finally:
        req = urllib.request.Request(f"http://127.0.0.1:{PORT}/api/quit", data=b"{}", method="POST",
                                     headers={"X-T71-Studio": "1", "Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=5)
        srv.wait(timeout=10)


main()
