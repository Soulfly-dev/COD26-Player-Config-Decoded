"""Build a portable Windows ZIP of the settings editor. Extract all and open COD26-Editor.exe.
The ZIP includes the official CPython embeddable package, so the other PC does not need Python."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
import urllib.request
import zipfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
PYTHON = "3.12.10"
EMBED = "python-%s-embed-amd64.zip" % PYTHON
EMBED_URL = "https://www.python.org/ftp/python/%s/%s" % (PYTHON, EMBED)
EMBED_MD5 = "fe8ef205f2e9c3ba44d0cf9954e1abd3"
EMBED_SHA256 = "4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3"
APP = "COD26-Editor"
WINDOWS = ROOT / "tools" / "windows"
ICON = WINDOWS / (APP + ".ico")
REENCODE = (
    "branches.py", "catalog.py", "controls.tsv", "expanded.tsv", "experimental.py", "experimental.tsv",
    "favorites.py", "live.py", "menu_editor.py", "menu_text.py", "player_text.py", "presets.py", "recover.py",
    "specifics.py", "specifics.tsv", "stage.py", "standard.py", "transfer.py",
)
DECODER = (
    "categories.tsv", "decode.py", "descriptors.py", "evidence.py", "historical.tsv", "identifiers.py",
    "labels.py", "layouts.py", "links.tsv", "menu_pages.tsv", "menu_paths.py", "names.tsv",
    "option_registry.py", "option_registry.tsv", "options.tsv", "read_player.py", "reference.py",
    "registry_en.tsv", "sources.json", "structures.py", "validate_export.py",
)
MENU = ("display.js", "index.html", "menu.css", "menu.js", "portable.js", "state.js")
README = """COD26 settings editor

1. Unzip this folder anywhere except the Call of Duty players folder.
2. Exit Call of Duty.
3. Double-click COD26-Editor.exe. Keep the app folder beside it.
   To put the editor on your desktop, create a shortcut to the EXE.

The editor opens in your browser. Python is included. Nothing is installed.
Settings are written only when you press Swap. Backups stay in
%LOCALAPPDATA%\\COD26-Editor.

The editor opens in your browser with no command window. Choose Close app
in the page when you are finished.
"""


def digest(path, algorithm):
    hashed = hashlib.new(algorithm)
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1 << 20), b""):
            hashed.update(chunk)
    return hashed.hexdigest()


def cache_dir():
    base = os.environ.get("LOCALAPPDATA")
    return Path(base) / "COD26-Research" / "portable-cache" if base else Path.home() / ".cod26-portable-cache"


def embed_zip(cache):
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / EMBED
    if not path.is_file() or digest(path, "sha256") != EMBED_SHA256:
        print("Downloading", EMBED_URL, flush=True)
        urllib.request.urlretrieve(EMBED_URL, path)
    if digest(path, "md5") != EMBED_MD5 or digest(path, "sha256") != EMBED_SHA256:
        path.unlink(missing_ok=True)
        raise SystemExit("The downloaded Python package did not match the official checksums.")
    return path


def copy_file(source, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(source, dest)


def compile_launcher(output, icon):
    """Use the Windows .NET Framework compiler only on the build machine."""
    dotnet = Path(os.environ.get("SystemRoot", r"C:\Windows")) / "Microsoft.NET"
    compiler = next((path for arch in ("Framework64", "Framework")
                     if (path := dotnet / arch / "v4.0.30319" / "csc.exe").is_file()), None)
    if not compiler:
        raise SystemExit("Build on Windows with the .NET Framework 4.x C# compiler installed.")
    subprocess.run([str(compiler), "/nologo", "/target:winexe", "/platform:x64", "/optimize+",
                    "/reference:System.Windows.Forms.dll",
                    "/win32icon:" + str(icon.resolve()), "/out:" + str(output.resolve()),
                    str(WINDOWS / "Launcher.cs")], check=True)


def add_signed_launcher(source, output):
    """Check the exact bytes going into the ZIP. Never recompile or edit them after signing."""
    tool = shutil.which("signtool.exe")
    if not tool:
        raise SystemExit("Run the signed build with Windows SDK signtool.exe on PATH.")
    shutil.copyfile(source, output)
    # Authenticode policy, all signatures. Reject errors and warnings, including a missing timestamp.
    subprocess.run([tool, "verify", "/pa", "/all", "/tw", "/v", str(output.resolve())], check=True)


def assemble(folder, runtime, icon=ICON, signed_launcher=None):
    folder.mkdir(parents=True)
    output = folder / (APP + ".exe")
    if signed_launcher:
        add_signed_launcher(signed_launcher, output)
    else:
        compile_launcher(output, icon)
    app = folder / "app"
    python = app / "python"
    with zipfile.ZipFile(runtime) as z:
        z.extractall(python)
    pth = python / ("python%s._pth" % PYTHON.replace(".", "")[:3])
    pth.write_text("python%s.zip\n.\n..\\reencode\n..\\decoder\n" % PYTHON.replace(".", "")[:3], encoding="ascii")
    for name in REENCODE:
        copy_file(HERE / name, app / "reencode" / name)
    for name in MENU:
        copy_file(HERE / "menu" / name, app / "reencode" / "menu" / name)
    for name in DECODER:
        copy_file(ROOT / "decoder" / name, app / "decoder" / name)
    (app / "README.txt").write_text(README, encoding="ascii", newline="\r\n")
    license_src = python / "LICENSE.txt"
    if license_src.is_file():
        copy_file(license_src, app / "PYTHON-LICENSE.txt")
    missing = [str(path.relative_to(folder)) for path in folder.rglob("*") if path.is_file() and path.stat().st_size == 0]
    if missing:
        raise SystemExit("Empty file in the portable folder: " + missing[0])
    if not (python / "python.exe").is_file():
        raise SystemExit("The embeddable package did not contain python.exe.")


def write_zip(folder, dest):
    dest.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(dest, "x", zipfile.ZIP_DEFLATED) as z:
        for path in sorted(folder.rglob("*")):
            if path.is_file():
                z.write(path, path.relative_to(folder))
    return dest


def smoke(archive):
    """Test the actual download after extraction, from outside the app, with synthetic data."""
    import http.client
    import json
    import time
    from urllib.parse import urlsplit
    from test_live import plant

    with TemporaryDirectory() as root:
        root = Path(root).resolve()
        folder = root / "Extracted editor"
        with zipfile.ZipFile(archive) as z:
            z.extractall(folder)
        if {p.name for p in folder.iterdir()} != {APP + ".exe", "app"}:
            raise SystemExit("Unexpected files at the top of the Windows ZIP.")
        players, data = plant(root / "Test account" / "players"), root / "App data"
        log = root / "startup.log"
        with log.open("wb") as output:
            proc = subprocess.Popen([str(folder / (APP + ".exe")), "--players", str(players),
                                     "--data", str(data), "--no-browser"], cwd=root, stdin=subprocess.DEVNULL,
                                    stdout=output, stderr=subprocess.STDOUT)
        url = None
        deadline = time.monotonic() + 30
        try:
            while time.monotonic() < deadline:
                lines = log.read_bytes().splitlines(keepends=True)
                url = next((line.decode("ascii").strip() for line in lines
                            if line.startswith(b"http://127.0.0.1:") and line.endswith(b"\n")), None)
                if url or proc.poll() is not None:
                    break
                time.sleep(0.1)
            if not url:
                raise SystemExit("The portable editor did not start.\n" + log.read_text(errors="replace"))
            parsed = urlsplit(url)

            def request(part):
                conn = http.client.HTTPConnection(parsed.hostname, parsed.port, timeout=5)
                try:
                    if part == "shutdown":
                        conn.request("POST", parsed.path + part, b"{}",
                                     {"Origin": "http://" + parsed.netloc, "Content-Type": "application/json"})
                    else:
                        conn.request("GET", parsed.path + part)
                    reply = conn.getresponse()
                    return reply.status, reply.read()
                finally:
                    conn.close()

            try:
                status, page = request("")
                if status != 200 or b"COD26" not in page:
                    raise SystemExit("The portable editor page did not load.")
                while True:
                    status, payload = request("state")
                    if status != 409 or time.monotonic() >= deadline:
                        break
                    time.sleep(0.1)
                if status != 200 or Path(json.loads(payload)["live"]["players"]) != players:
                    raise SystemExit("The portable editor could not load the test profile. Close the game and retry.")
            finally:
                request("shutdown")
                proc.wait(10)
            if proc.returncode:
                raise SystemExit("The Windows launcher exited with code %d." % proc.returncode)
        finally:
            if proc.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(proc.pid), "/T", "/F"], check=False)
                else:
                    proc.kill()
                proc.wait(5)
    print("Portable launcher smoke test passed.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, help="ZIP path (default %%LOCALAPPDATA%%\\COD26-Research\\dist)")
    parser.add_argument("--smoke", action="store_true", help="start the built editor against a temporary players folder")
    parser.add_argument("--icon", type=Path, default=ICON, help="Windows desktop icon (.ico)")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--launcher-only", type=Path, metavar="EXE", help="compile a launcher for signing and stop")
    mode.add_argument("--signed-launcher", type=Path, metavar="EXE",
                      help="verify a timestamped launcher, package it unchanged and run the smoke test")
    args = parser.parse_args()
    if args.launcher_only and (args.smoke or args.out):
        parser.error("--launcher-only writes just the EXE. Omit --out and --smoke.")
    if args.signed_launcher and (not args.signed_launcher.is_file() or args.signed_launcher.suffix.lower() != ".exe"):
        parser.error("Supply the signed editor launcher .exe.")
    if not args.signed_launcher and (not args.icon.is_file() or args.icon.suffix.lower() != ".ico"):
        parser.error("Supply the desktop .ico using --icon or add " + str(ICON))
    if args.launcher_only:
        if args.launcher_only.suffix.lower() != ".exe" or args.launcher_only.exists():
            parser.error("--launcher-only needs a new .exe path to avoid overwriting a signed file.")
        args.launcher_only.parent.mkdir(parents=True, exist_ok=True)
        compile_launcher(args.launcher_only, args.icon)
        print("Ready for signing:", args.launcher_only)
        return
    cache = cache_dir()
    name = APP + (".zip" if args.signed_launcher else "-preview.zip")
    dest = args.out or (cache.parent / "dist" / name)
    if dest.suffix.lower() != ".zip":
        parser.error("--out must be a ZIP path.")
    runtime = embed_zip(cache)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=dest.parent) as tmp:
        folder = Path(tmp) / APP
        assemble(folder, runtime, args.icon, args.signed_launcher)
        archive = write_zip(folder, Path(tmp) / dest.name)
        if args.smoke or args.signed_launcher:
            smoke(archive)
        archive.replace(dest)
    print(dest, dest.stat().st_size)


if __name__ == "__main__":
    main()
