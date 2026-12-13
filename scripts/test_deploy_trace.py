import base64
import errno
import hashlib
import importlib.util
import shutil
import stat
import tempfile
import unittest
from pathlib import Path, PurePosixPath
from types import SimpleNamespace
from unittest.mock import patch


spec = importlib.util.spec_from_file_location("deploy_trace", Path(__file__).with_name("deploy-trace.py"))
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class LocalSftp:
    """Run the production SFTP operations against a disposable remote tree."""

    def __init__(self, directory):
        self.directory = directory
        self.link = None
        self.fail_publish = False
        self.lose_acknowledgement = False

    def path(self, name):
        path = PurePosixPath(name)
        if ".." in path.parts or not path.is_absolute():
            raise AssertionError(f"Unexpected remote path: {name}")
        return self.directory.joinpath(*path.parts[1:])

    def lstat(self, name):
        if str(name) == self.link:
            return SimpleNamespace(st_mode=stat.S_IFLNK | 0o777)
        return self.path(name).lstat()

    def mkdir(self, name, mode=0o777):
        self.path(name).mkdir(mode)

    def put(self, source, target):
        shutil.copyfile(source, self.path(target))

    def open(self, name, mode="r"):
        return self.path(name).open(mode)

    def rename(self, source, target):
        if self.fail_publish and str(target).endswith(("/apps/trace/server", "/apps/trace/server/start.ts")):
            self.fail_publish = False
            raise OSError(errno.EIO, "Simulated interrupted publish")
        if self.path(target).exists():
            raise FileExistsError(target)
        self.path(source).rename(self.path(target))
        if self.lose_acknowledgement and str(target).endswith("/apps/trace/dist"):
            self.lose_acknowledgement = False
            raise OSError(errno.EIO, "Simulated lost rename acknowledgement")

    def remove(self, name):
        self.path(name).unlink()

    def rmdir(self, name):
        self.path(name).rmdir()


class DeployTraceTest(unittest.TestCase):
    root = "/trace.sweetwater.technology"

    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        base = Path(temp.name)
        self.sftp = LocalSftp(base / "remote")
        self.live = self.sftp.path(self.root)
        self.build = base / "local-trace"
        self.previous = {
            "apps/trace/server/start.ts": "old start",
            "apps/trace/model.ts": "old model",
            "apps/trace/dist/index.html": "old index",
            "apps/trace/dist/assets/old.js": "old asset",
        }
        self.protected = {
            "app.js": "production adapter",
            "public/.htaccess": "hosting configuration",
            "private/operator.html": "launcher fixture",
            ".env": "hosting environment fixture",
            "apps/trace/server/operator-only.ts": "host-only fixture",
        }
        self.new = {
            "server/start.ts": "new start",
            "server/http.ts": "new HTTP handler",
            "server/interview.ts": "new runtime",
            "model.ts": "new model",
            "interview-model.ts": "new interview model",
            "pilot-model.ts": "new pilot model",
            "company-website-model.ts": "new website research model",
            "text-policy.ts": "new text policy",
            "dist/index.html": ('<script type="module" crossorigin src="/assets/index-updated.js"></script>'
                                '<link rel="stylesheet" href="/assets/index-updated.css">'),
            "dist/assets/index-updated.js": 'const deps=["assets/Pilot-new.css"];import("./Pilot-new.js");',
            "dist/assets/index-updated.css": "main { display: grid }",
            "dist/assets/Pilot-new.js": 'import "./shared-new.js";',
            "dist/assets/Pilot-new.css": "@font-face{src:url(/assets/Trace-new.woff2)}",
            "dist/assets/shared-new.js": 'import "./index-updated.js";',
            "dist/assets/Trace-new.woff2": "font fixture",
        }
        self.write_fixture(self.live, {**self.previous, **self.protected})
        (self.live / "tmp").mkdir()
        self.write_fixture(self.build, {**self.new, ".env.local": "local-only fixture"})

    @staticmethod
    def write_fixture(root, contents):
        for name, text in contents.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding="utf-8")

    def assert_contents(self, contents):
        for name, text in contents.items():
            with self.subTest(path=name):
                self.assertEqual((self.live / name).read_text(encoding="utf-8"), text)

    def deploy(self, verify):
        release.deploy(self.sftp, self.root, self.build, verify, "1234567890")

    def test_target_requires_private_trace_runtime(self):
        self.assertEqual(release.find_app_root(self.sftp), self.root)
        (self.live / "app.js").unlink()
        self.write_fixture(self.sftp.path("/httpdocs"), {**self.previous, **self.protected})
        with self.assertRaises(RuntimeError):
            release.find_app_root(self.sftp)

    def test_rejects_symlinked_runtime_directory(self):
        self.sftp.link = self.root + "/apps/trace/server"
        with self.assertRaises(RuntimeError):
            release.find_app_root(self.sftp)

    def test_accepts_only_pinned_host_keys(self):
        key_bytes = b"synthetic public host key"
        key = SimpleNamespace(asbytes=lambda: key_bytes)
        pin = base64.b64encode(hashlib.sha256(key_bytes).digest()).decode().rstrip("=")
        release.check_host_key(key, "SHA256:" + pin)
        with self.assertRaises(RuntimeError):
            release.check_host_key(key, "SHA256:" + "A" * 43)

    def test_identifies_the_trace_entry_on_a_cdn_served_page(self):
        beacon = '<script type="module" src="https://static.cloudflareinsights.com/beacon.min.js"></script>'
        entry = '<script type="module" crossorigin src="/assets/index-updated.js"></script>'
        self.assertEqual(release.parse_page(beacon + entry), ("/assets/index-updated.js", set()))
        versioned = beacon.replace("beacon.min.js", "beacon.min.js/v123456")
        self.assertEqual(release.parse_page(entry + versioned), ("/assets/index-updated.js", set()))
        for invalid in (beacon, entry + entry, entry + entry.replace("updated", "old"),
                        entry + entry.replace(".js", ".js#second"), entry + entry.replace(".js", ".js?v=2"),
                        entry + beacon.replace("cloudflareinsights.com", "example.test")):
            with self.subTest(invalid=invalid), self.assertRaises(RuntimeError):
                release.parse_page(invalid)

    def test_rejects_incomplete_build_before_staging(self):
        for name, text in self.new.items():
            if not name.startswith("dist/assets/"):
                continue
            with self.subTest(asset=name):
                path = self.build / name
                path.unlink()
                with self.assertRaisesRegex(RuntimeError, "Missing or empty Trace asset"):
                    release.release_paths(self.build)
                path.write_text(text, encoding="utf-8")

    def verify_fixture(self, replacements):
        requested = set()
        types = {".js": "application/javascript", ".css": "text/css", ".woff2": "font/woff2"}

        def fetch(_opener, path):
            requested.add(path)
            if path in replacements:
                return replacements[path]
            if path == "/demo/map/":
                return 200, "text/html", self.new["dist/index.html"].encode()
            if path == "/api/workspace":
                return 401, "application/json", b"{}"
            return 200, types[Path(path).suffix], self.new["dist" + path].encode()

        # Keep the test offline and expire retries immediately after the first failed check.
        with patch.object(release, "fetch", fetch), patch.object(release.time, "monotonic", side_effect=[0, 121]):
            release.verify_live(self.build)
        return requested

    def test_probes_all_required_assets_and_workspace(self):
        expected = {name[4:] for name in self.new if name.startswith("dist/assets/")}
        self.assertEqual(self.verify_fixture({}), expected | {"/demo/map/", "/api/workspace"})

    def test_rejects_incomplete_or_incorrect_public_assets(self):
        broken = {
            "/demo/map/": (200, "text/html", self.new["dist/index.html"].split("<link")[0].encode()),
            "/assets/index-updated.js": (200, "text/plain", self.new["dist/assets/index-updated.js"].encode()),
            "/assets/Pilot-new.js": (404, "text/html", b"missing route"),
            "/assets/shared-new.js": (200, "text/javascript", b"old build"),
            "/assets/Pilot-new.css": (200, "text/html", self.new["dist/assets/Pilot-new.css"].encode()),
            "/assets/Trace-new.woff2": (200, "font/woff2", b"old font"),
        }
        for path, response in broken.items():
            with self.subTest(path=path), self.assertRaisesRegex(RuntimeError, "Public Trace verification failed"):
                self.verify_fixture({path: response})

    def test_installs_only_runtime_and_assets(self):
        seen = []

        def verify():
            self.assert_contents({"apps/trace/" + name: text for name, text in self.new.items()})
            seen.append(True)

        self.deploy(verify)
        self.assertEqual(seen, [True])
        self.assert_contents(self.protected)
        self.assertFalse((self.live / "apps/trace/.env.local").exists())
        self.assertTrue((self.live / "tmp/restart.txt").is_file())

    def test_failed_health_check_restores_previous_release(self):
        def fail_verification():
            raise RuntimeError("Simulated failed tester check")

        with self.assertRaises(RuntimeError):
            self.deploy(fail_verification)
        self.assert_contents({**self.previous, **self.protected})
        self.assertFalse((self.live / "apps/trace/interview-model.ts").exists())
        self.assertFalse((self.live / "apps/trace/text-policy.ts").exists())
        self.assertFalse((self.live / "apps/trace/server/interview.ts").exists())

    def test_interrupted_publish_restores_previous_release(self):
        self.sftp.fail_publish = True
        with self.assertRaises((OSError, RuntimeError)):
            self.deploy(lambda: self.fail("Partial deployment reached verification"))
        self.assertFalse(self.sftp.fail_publish)
        self.assert_contents({**self.previous, **self.protected})

    def test_lost_rename_acknowledgement_restores_previous_dist(self):
        self.sftp.lose_acknowledgement = True
        with self.assertRaises(OSError):
            self.deploy(lambda: self.fail("Interrupted deployment reached verification"))
        self.assertFalse(self.sftp.lose_acknowledgement)
        self.assert_contents({**self.previous, **self.protected})
        self.assertFalse((self.live / "apps/trace/dist/assets/index-updated.js").exists())


if __name__ == "__main__":
    unittest.main()
