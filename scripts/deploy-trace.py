"""Deploy a reviewed Trace build to the existing Plesk Passenger application."""

import argparse
import base64
import errno
import hashlib
from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import stat
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from uuid import uuid4


ORIGIN = "https://trace.sweetwater.technology"
ROOTS = ("/var/www/vhosts/sweetwater.technology/trace.sweetwater.technology",
         "/trace.sweetwater.technology")
MODELS = ("model.ts", "pilot-model.ts", "interview-model.ts", "company-website-model.ts", "text-policy.ts")
ASSET_NAME = re.compile(r"[\w.-]+\.(?:js|css|woff2)", re.ASCII)
CLOUDFLARE_BEACON = re.compile(r"https://static\.cloudflareinsights\.com/beacon\.min\.js(?:/[\w.-]+)?", re.ASCII)


def check_host_key(key, fingerprints):
    allowed = re.split(r"[\s,]+", fingerprints.strip())
    if not all(re.fullmatch(r"SHA256:[A-Za-z0-9+/]{43}", item) for item in allowed):
        raise RuntimeError("Configure valid SHA-256 SSH host key fingerprints.")
    digest = base64.b64encode(hashlib.sha256(key.asbytes()).digest()).decode().rstrip("=")
    if "SHA256:" + digest not in allowed:
        raise RuntimeError("The SSH host key does not match a trusted fingerprint.")


def mode(sftp, path):
    try:
        return sftp.lstat(path).st_mode
    except OSError as error:
        if error.errno == errno.ENOENT:
            return None
        raise


def find_app_root(sftp):
    directories = ("", "/public", "/apps", "/apps/trace", "/apps/trace/server", "/apps/trace/dist")
    for root in ROOTS:
        try:
            visible = mode(sftp, root)
        except PermissionError:
            # A subscription-scoped login may deny access to /var/www/vhosts.
            continue
        if not stat.S_ISDIR(visible or 0):
            continue
        if not all(stat.S_ISDIR(mode(sftp, root + sub) or 0) for sub in directories[1:]):
            continue
        if not all(stat.S_ISREG(mode(sftp, root + "/" + name) or 0)
                   for name in ("app.js", "apps/trace/server/start.ts")):
            continue
        tmp = mode(sftp, root + "/tmp")
        if tmp is not None:
            if not stat.S_ISDIR(tmp):
                raise RuntimeError("Passenger tmp is not a regular directory.")
            marker = mode(sftp, root + "/tmp/restart.txt")
            if marker is not None and not stat.S_ISREG(marker):
                raise RuntimeError("Unsafe Passenger restart marker.")
        return root
    raise RuntimeError("The SFTP account cannot see the expected Trace application layout.")


# Vite emits relative ES module imports and a flat assets/... preload table.
ASSET_REFERENCE = re.compile(r"""["'`](?:\./|/?assets/)([\w.-]+\.(?:js|css|woff2))["'`]""", re.ASCII)
CSS_URL = re.compile(r"""url\(\s*["']?(?:\./|/?assets/)?([\w.-]+\.(?:css|woff2))["']?\s*\)""", re.ASCII)
ASSET_TYPES = {".js": {"text/javascript", "application/javascript"}, ".css": {"text/css"}, ".woff2": {"font/woff2"}}


class EntryParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = []
        self.links = set()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        source = attributes.get("src") or ""
        if tag == "script" and attributes.get("type") == "module" and not CLOUDFLARE_BEACON.fullmatch(source):
            self.entries.append(source)
        href = attributes.get("href") or ""
        if tag == "link" and href.startswith("/assets/") and (attributes.get("rel") or "") in {"stylesheet", "modulepreload", "preload"}:
            self.links.add((attributes["rel"], href))


def parse_page(html):
    parser = EntryParser()
    parser.feed(html)
    if len(parser.entries) != 1 or not re.fullmatch(r"/assets/[\w.-]+\.js", parser.entries[0], re.ASCII):
        raise RuntimeError("Expected a single built Trace JavaScript entry.")
    return parser.entries[0], parser.links


def expected_assets(local_trace):
    """Follow the page and Vite chunk references, including lazy routes and shared styles."""
    dist = local_trace / "dist"
    entry, links = parse_page((dist / "index.html").read_text(encoding="utf-8"))
    pending = {entry, *(href for _, href in links)}
    assets = {}
    while pending:
        url = pending.pop()
        if url in assets:
            continue
        name = url.removeprefix("/assets/")
        if not ASSET_NAME.fullmatch(name):
            raise RuntimeError("Unexpected Trace asset reference.")
        path = dist / "assets" / name
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise RuntimeError(f"Missing or empty Trace asset: {name}")
        assets[url] = path.read_bytes()
        if path.suffix in {".js", ".css"}:
            source = assets[url].decode("utf-8")
            pending.update("/assets/" + item for item in ASSET_REFERENCE.findall(source))
            if path.suffix == ".css":
                pending.update("/assets/" + item for item in CSS_URL.findall(source))
    return (entry, links), assets


def release_paths(local_trace):
    """Limit uploads to production models, server modules and the browser build."""
    dist = local_trace / "dist"
    server = local_trace / "server"
    if any(path.is_symlink() or not path.is_dir() for path in (dist, server, dist / "assets")):
        raise RuntimeError("Missing or unsafe local Trace build directories.")
    contents = sorted(dist.rglob("*"))
    for path in contents:
        if path.is_symlink() or not (
            path == dist / "assets" or
            (path.is_file() and (path == dist / "index.html" or
             (path.parent == dist / "assets" and ASSET_NAME.fullmatch(path.name))))
        ):
            raise RuntimeError("Unexpected file in the Trace web build.")
    expected_assets(local_trace)
    modules = sorted(server.glob("*.ts"))
    if not {"start.ts", "http.ts", "interview.ts"} <= {path.name for path in modules}:
        raise RuntimeError("The Trace server release is incomplete.")
    files = [local_trace / name for name in MODELS] + modules
    if any(path.is_symlink() or not path.is_file() for path in files):
        raise RuntimeError("Missing or unsafe Trace release file.")
    return [path.relative_to(local_trace).as_posix() for path in files] + ["dist"]


def put_file(sftp, local, remote):
    # Paramiko confirms the uploaded byte count. The final public check verifies
    # the exact JS content that a tester receives.
    sftp.put(str(local), remote)


def restart(sftp, root):
    tmp = root + "/tmp"
    if mode(sftp, tmp) is None:
        sftp.mkdir(tmp)
    if not stat.S_ISDIR(mode(sftp, tmp) or 0):
        raise RuntimeError("Unsafe Passenger restart directory.")
    marker = tmp + "/restart.txt"
    present = mode(sftp, marker)
    if present is not None and not stat.S_ISREG(present):
        raise RuntimeError("Unsafe Passenger restart marker.")
    with sftp.open(marker, "w"):
        pass


def deploy(sftp, root, local_trace, verify, release_id):
    if root not in ROOTS or not re.fullmatch(r"[A-Za-z0-9_-]{1,100}", release_id):
        raise RuntimeError("Invalid Trace release target or identifier.")
    paths = release_paths(local_trace)
    remote = root + "/apps/trace/"
    # All staged content and rollback copies stay outside the public directory.
    release = root + "/.trace-release-" + release_id
    stage, backup = release + "/stage/", release + "/backup/"
    lock = root + "/.trace-deploy-lock"
    sftp.mkdir(lock, 0o700)
    keep_lock = False
    try:
        for directory in (release, stage.rstrip("/"), backup.rstrip("/"),
                          stage + "server", backup + "server"):
            sftp.mkdir(directory, 0o700)
        for directory in (stage + "dist", stage + "dist/assets"):
            sftp.mkdir(directory, 0o755)
        for name in paths[:-1]:
            put_file(sftp, local_trace / name, stage + name)
        for path in sorted((local_trace / "dist").rglob("*")):
            if path.is_file():
                put_file(sftp, path, stage + path.relative_to(local_trace).as_posix())

        original = {}
        for name in paths:
            original[name] = mode(sftp, remote + name)
            if original[name] is not None:
                expected = stat.S_ISDIR if name == "dist" else stat.S_ISREG
                if not expected(original[name]):
                    raise RuntimeError("Unsafe existing Trace release path.")
        attempted = []
        try:
            for name in paths:
                attempted.append(name)
                if original[name] is not None:
                    sftp.rename(remote + name, backup + name)
                sftp.rename(stage + name, remote + name)
            restart(sftp, root)
            verify()
        except BaseException:
            try:
                # Inspect the actual paths in case a rename completed before its
                # acknowledgment was lost. Never overwrite an existing backup.
                for name in reversed(attempted):
                    if mode(sftp, stage + name) is None:
                        sftp.rename(remote + name, stage + name)
                    if mode(sftp, backup + name) is not None:
                        sftp.rename(backup + name, remote + name)
                    if mode(sftp, remote + name) != original[name]:
                        raise RuntimeError("The restored Trace path needs manual inspection.")
                restart(sftp, root)
            except BaseException as rollback_error:
                keep_lock = True
                raise RuntimeError("Rollback was interrupted. Inspect " + release +
                                   " before removing the deployment lock.") from rollback_error
            raise
        print("Trace release verified. Previous files are retained in " + backup)
    finally:
        if not keep_lock:
            sftp.rmdir(lock)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def fetch(opener, path):
    request = Request(ORIGIN + path + "?trace_check=" + uuid4().hex,
                      headers={"Cache-Control": "no-cache", "User-Agent": "Trace-Release-Verification"})
    try:
        response = opener.open(request, timeout=8)
    except HTTPError as error:
        response = error
    with response:
        body = response.read(4 * 1024 * 1024 + 1)
        if len(body) > 4 * 1024 * 1024:
            raise RuntimeError("Oversize Trace verification response.")
        return response.status, response.headers.get_content_type(), body


def verify_live(local_trace):
    expected_page, assets = expected_assets(local_trace)
    opener = build_opener(NoRedirect)
    deadline = time.monotonic() + 120
    while True:
        try:
            status, kind, page = fetch(opener, "/demo/map/")
            if status != 200 or kind != "text/html" or parse_page(page.decode()) != expected_page:
                raise ValueError("release entry")
            for url, expected in assets.items():
                status, kind, body = fetch(opener, url)
                if status != 200 or kind not in ASSET_TYPES[Path(url).suffix] or body != expected:
                    raise ValueError(f"release asset {url}")
            status, kind, data = fetch(opener, "/api/workspace")
            if status != 401 or kind != "application/json" or not isinstance(json.loads(data), dict):
                raise ValueError("workspace authentication")
            return
        except (URLError, TimeoutError, OSError, ValueError, RuntimeError) as error:
            if time.monotonic() >= deadline:
                raise RuntimeError("Public Trace verification failed after the restart.") from error
            time.sleep(4)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check-only", action="store_true", help="verify the local package and remote application layout without writing")
    args = parser.parse_args()
    import paramiko

    class PinnedHost(paramiko.MissingHostKeyPolicy):
        def missing_host_key(self, client, hostname, key):
            check_host_key(key, os.environ["TRACE_HOST_KEY_FINGERPRINTS"])

    local = Path(__file__).resolve().parents[1] / "apps/trace"
    if args.check_only:
        release_paths(local)
    with paramiko.SSHClient() as client:
        client.set_missing_host_key_policy(PinnedHost())
        client.connect(os.environ["IONOS_HOST"], port=int(os.environ["IONOS_PORT"]),
                       username=os.environ["IONOS_USERNAME"], password=os.environ["IONOS_PASSWORD"],
                       allow_agent=False, look_for_keys=False, timeout=15, banner_timeout=15, auth_timeout=15)
        with client.open_sftp() as sftp:
            sftp.get_channel().settimeout(30)
            root = find_app_root(sftp)
            print("Verified Trace Passenger application at " + root, flush=True)
            if not args.check_only:
                deploy(sftp, root, local, lambda: verify_live(local), uuid4().hex)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as error:
        sys.exit(str(error))
    except Exception as error:
        sys.exit("Trace release failed (" + type(error).__name__ + ").")
