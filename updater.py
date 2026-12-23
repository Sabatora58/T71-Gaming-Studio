"""アプリの更新: GitHub のリリースに新しい版があるか調べ、EXE を入れ替える。

 - 調べる先は下の REPOS に固定(画面から別の場所を指定することはできない)
 - 取得するのは「最新リリースに添付された .exe」だけ。github.com の当該リポジトリのリリース以外の URL は受け付けない
 - ダウンロード後に大きさ・SHA-256(GitHub が公開している場合)・実行ファイルの形式を確かめてから入れ替える
 - 入れ替えは「いまの EXE を .old に改名 → 新しい EXE を元の名前に置く」。失敗したら元に戻す

Python 標準ライブラリだけで動く。
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import urllib.parse
import urllib.request

VERSION = "2.1.0"
# リポジトリ名を変えたあとも旧名の版から更新できるよう、新しい名前 → 旧名の順に調べる
REPOS = ("Sabatora58/T71-Gaming-Studio", "Sabatora58/T71-Studio")
API_BASE = "https://api.github.com"
USER_AGENT = "T71GamingStudio-updater"
MAX_BYTES = 100 * 1024 * 1024            # これより大きい添付ファイルは受け付けない
TIMEOUT_S = 15


class UpdateError(Exception):
    pass


def _test_base():
    """自動テスト用: 環境変数で調べる先をこの PC 内(127.0.0.1)の試験用サーバーに変えられる。それ以外の値は無視する。"""
    base = os.environ.get("T71STUDIO_UPDATE_API", "")
    u = urllib.parse.urlsplit(base)
    return base.rstrip("/") if u.scheme == "http" and u.hostname == "127.0.0.1" else None


def parse_version(text):
    """'v2.1.0' → (2, 1, 0)。数字の並びとして読めないものは None。"""
    m = re.fullmatch(r"v?(\d+)\.(\d+)(?:\.(\d+))?", str(text).strip())
    return tuple(int(x or 0) for x in m.groups()) if m else None


def is_newer(latest, current=VERSION):
    a, b = parse_version(latest), parse_version(current)
    return bool(a and b and a > b)


def allowed_url(url):
    """添付ファイルの URL が、REPOS のどれかのリリースのものかを確かめる。"""
    u = urllib.parse.urlsplit(url)
    test = _test_base()
    if test and url.startswith(test + "/"):
        return True
    return u.scheme == "https" and u.hostname == "github.com" and any(u.path.lower().startswith(f"/{r.lower()}/releases/download/") for r in REPOS)


def pick_asset(release):
    """リリースの添付から EXE を 1 つ選ぶ。戻り値 { name, url, size, sha256 } または None。"""
    for a in release.get("assets") or []:
        name, url, size = str(a.get("name", "")), str(a.get("browser_download_url", "")), a.get("size")
        if not name.lower().endswith(".exe") or not isinstance(size, int) or not 0 < size <= MAX_BYTES:
            continue
        if not allowed_url(url):
            continue
        digest = str(a.get("digest") or "")
        sha = digest[7:].lower() if digest.startswith("sha256:") and re.fullmatch(r"[0-9a-fA-F]{64}", digest[7:]) else None
        return {"name": name, "url": url, "size": size, "sha256": sha}
    return None


def _get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(req, timeout=TIMEOUT_S) as res:
        return json.loads(res.read(2 * 1024 * 1024).decode("utf-8"))


def latest_release():
    """最新リリースを調べる。戻り値 { version, tag, page, asset, repo }。見つからなければ UpdateError。"""
    base = _test_base() or API_BASE
    last = None
    for repo in REPOS:
        try:
            rel = _get_json(f"{base}/repos/{repo}/releases/latest")
        except Exception as e:           # 旧名・新名のどちらかは 404 になりうるので、次を試す
            last = e
            continue
        tag = str(rel.get("tag_name", ""))
        if not parse_version(tag):
            last = UpdateError(f"リリースの版番号を読めません: {tag[:40]}")
            continue
        return {"version": tag.lstrip("v"), "tag": tag, "page": f"https://github.com/{repo}/releases/latest", "asset": pick_asset(rel), "repo": repo}
    raise UpdateError(f"最新版を確認できませんでした: {last}")


def check(can_install):
    """画面に返す更新情報。通信できないときは error を入れて返す(起動のたびに出るので例外にしない)。"""
    out = {"current": VERSION, "latest": None, "available": False, "canInstall": False, "page": f"https://github.com/{REPOS[0]}/releases/latest"}
    try:
        rel = latest_release()
    except Exception as e:
        out["error"] = str(e)
        return out
    out.update(latest=rel["version"], available=is_newer(rel["tag"]), page=rel["page"])
    out["canInstall"] = bool(out["available"] and can_install and rel["asset"])
    return out


def download(asset, dest):
    """添付ファイルを dest に保存し、大きさ・ハッシュ・形式を確かめる。"""
    req = urllib.request.Request(asset["url"], headers={"User-Agent": USER_AGENT, "Accept": "application/octet-stream"})
    sha, total = hashlib.sha256(), 0
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT_S) as res, open(dest, "wb") as f:
            while True:
                chunk = res.read(1 << 16)
                if not chunk:
                    break
                total += len(chunk)
                if total > asset["size"]:
                    raise UpdateError("ダウンロードした大きさが公開されている値を超えました")
                sha.update(chunk)
                f.write(chunk)
        if total != asset["size"]:
            raise UpdateError(f"ダウンロードが途中で切れました({total} / {asset['size']} バイト)")
        if asset.get("sha256") and sha.hexdigest() != asset["sha256"]:
            raise UpdateError("ダウンロードしたファイルのハッシュが公開されている値と一致しません")
        with open(dest, "rb") as f:
            if f.read(2) != b"MZ":
                raise UpdateError("ダウンロードしたファイルが実行ファイルではありません")
    except Exception:
        _remove(dest)
        raise


def _remove(path):
    try:
        os.remove(path)
    except OSError:
        pass


def install(exe_path):
    """最新版を取得して exe_path と入れ替える。戻り値は入れ替えた版番号。新しい版が無ければ UpdateError。"""
    rel = latest_release()
    if not is_newer(rel["tag"]):
        raise UpdateError("すでに最新版です")
    if not rel["asset"]:
        raise UpdateError("最新リリースに EXE が添付されていません")
    new, old = exe_path + ".new", exe_path + ".old"
    download(rel["asset"], new)
    _remove(old)
    try:
        os.replace(exe_path, old)        # 実行中の EXE でも改名はできる(上書きはできない)
    except OSError as e:
        _remove(new)
        raise UpdateError(f"いまの EXE を退避できませんでした(書き込めない場所に置かれていませんか): {e}") from e
    try:
        os.replace(new, exe_path)
    except OSError as e:
        os.replace(old, exe_path)        # 元に戻す
        _remove(new)
        raise UpdateError(f"新しい EXE を配置できませんでした: {e}") from e
    return rel["version"]


def cleanup(exe_path):
    """前回の更新で残った古い EXE を消す(まだ終了処理中で消せなければ、次回の起動時に消える)。"""
    _remove(exe_path + ".old")
    _remove(exe_path + ".new")
