"""updater.py のテスト。この PC 内の試験用サーバーを GitHub の代わりにする(外部とは通信しない)。
使い方: python -m unittest discover -s tests -p "test_*.py"
"""
import hashlib
import json
import os
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import updater  # noqa: E402

def read(path):
    with open(path, "rb") as f:
        return f.read()


NEW_EXE = b"MZ" + b"new-version" * 4000
STATE = {"release": None, "body": NEW_EXE}


class Fake(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.endswith("/releases/latest"):
            if STATE["release"] is None or updater.REPOS[0] not in self.path:
                self.send_response(404); self.end_headers(); return
            body = json.dumps(STATE["release"]).encode()
        elif self.path == "/dl/app.exe":
            body = STATE["body"]
        else:
            self.send_response(404); self.end_headers(); return
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class UpdaterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(("127.0.0.1", 0), Fake)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.base = f"http://127.0.0.1:{cls.srv.server_address[1]}"
        os.environ["T71STUDIO_UPDATE_API"] = cls.base

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()
        os.environ.pop("T71STUDIO_UPDATE_API", None)

    def release(self, tag="v99.0.0", size=None, digest=True, url=None, name="T71GamingStudio.exe"):
        asset = {"name": name, "browser_download_url": url or f"{self.base}/dl/app.exe", "size": len(NEW_EXE) if size is None else size}
        if digest:
            asset["digest"] = "sha256:" + hashlib.sha256(NEW_EXE).hexdigest()
        return {"tag_name": tag, "html_url": "x", "assets": [{"name": "notes.txt", "browser_download_url": f"{self.base}/dl/notes.txt", "size": 3}, asset]}

    def setUp(self):
        STATE["release"], STATE["body"] = self.release(), NEW_EXE
        self.dir = tempfile.TemporaryDirectory()
        self.exe = os.path.join(self.dir.name, "app.exe")
        with open(self.exe, "wb") as f:
            f.write(b"MZold")

    def tearDown(self):
        self.dir.cleanup()

    def test_versions(self):
        self.assertEqual(updater.parse_version("v2.1.0"), (2, 1, 0))
        self.assertEqual(updater.parse_version("2.10"), (2, 10, 0))
        self.assertIsNone(updater.parse_version("latest"))
        self.assertTrue(updater.is_newer("v2.10.0", "2.9.9"))
        self.assertFalse(updater.is_newer("v2.1.0", "2.1.0"))
        self.assertFalse(updater.is_newer("v1.9.9", "2.1.0"))
        self.assertFalse(updater.is_newer("nightly", "2.1.0"))

    def test_only_release_urls_of_the_fixed_repos_are_accepted(self):
        ok = f"https://github.com/{updater.REPOS[0]}/releases/download/v9/T71GamingStudio.exe"
        self.assertTrue(updater.allowed_url(ok))
        self.assertTrue(updater.allowed_url(f"https://github.com/{updater.REPOS[1]}/releases/download/v9/a.exe"))
        for bad in ["http://github.com/" + updater.REPOS[0] + "/releases/download/v9/a.exe",
                    "https://github.com/someone/else/releases/download/v9/a.exe",
                    "https://github.com.evil.example/" + updater.REPOS[0] + "/releases/download/v9/a.exe",
                    "https://evil.example/a.exe", "http://127.0.0.1:1/dl/app.exe", "file:///c:/a.exe"]:
            self.assertFalse(updater.allowed_url(bad), bad)
        rel = self.release(url="https://evil.example/a.exe")
        self.assertIsNone(updater.pick_asset(rel))
        self.assertIsNone(updater.pick_asset(self.release(size=updater.MAX_BYTES + 1)))

    def test_test_override_is_ignored_unless_it_points_at_this_machine(self):
        keep = os.environ["T71STUDIO_UPDATE_API"]
        try:
            for bad in ["https://evil.example", "http://evil.example", "http://127.0.0.1.evil.example:80"]:
                os.environ["T71STUDIO_UPDATE_API"] = bad
                self.assertIsNone(updater._test_base(), bad)
        finally:
            os.environ["T71STUDIO_UPDATE_API"] = keep

    def test_check(self):
        info = updater.check(True)
        self.assertEqual((info["latest"], info["available"], info["canInstall"]), ("99.0.0", True, True))
        self.assertFalse(updater.check(False)["canInstall"])
        STATE["release"] = self.release(tag="v" + updater.VERSION)
        self.assertFalse(updater.check(True)["available"])
        STATE["release"] = None
        info = updater.check(True)
        self.assertFalse(info["available"])
        self.assertIn("error", info)

    def test_install_swaps_the_exe_and_keeps_the_old_one(self):
        self.assertEqual(updater.install(self.exe), "99.0.0")
        self.assertEqual(read(self.exe), NEW_EXE)
        self.assertEqual(read(self.exe + ".old"), b"MZold")
        self.assertFalse(os.path.exists(self.exe + ".new"))
        updater.cleanup(self.exe)
        self.assertFalse(os.path.exists(self.exe + ".old"))

    def test_bad_downloads_leave_the_exe_untouched(self):
        cases = {
            "hash": lambda: STATE.update(body=b"MZ" + b"x" * (len(NEW_EXE) - 2)),
            "short": lambda: STATE.update(body=NEW_EXE[:100]),
            "long": lambda: STATE.update(body=NEW_EXE + b"extra"),
            "not exe": lambda: (STATE.update(body=b"<html>" + b"x" * (len(NEW_EXE) - 6)), STATE.update(release=self.release(digest=False))),
            "no asset": lambda: STATE.update(release={"tag_name": "v99.0.0", "assets": []}),
            "not newer": lambda: STATE.update(release=self.release(tag="v0.0.1")),
        }
        for name, arrange in cases.items():
            STATE["release"], STATE["body"] = self.release(), NEW_EXE
            arrange()
            with self.assertRaises(updater.UpdateError, msg=name):
                updater.install(self.exe)
            self.assertEqual(read(self.exe), b"MZold", name)
            self.assertFalse(os.path.exists(self.exe + ".new"), name)
            self.assertFalse(os.path.exists(self.exe + ".old"), name)


if __name__ == "__main__":
    unittest.main()
