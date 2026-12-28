"""Live mode: find the players folder, snapshot it, build a complete players folder,
verify it and swap it in with an archive. Python 3.9+ standard library only."""
import datetime
import errno
import hashlib
import io
import json
import os
from pathlib import Path
import platform
import re
import secrets
import shutil
import stat
import struct
import subprocess
import sys
import tempfile
import threading
import traceback
import zipfile
import zlib
from collections import Counter

import menu_editor as editor
import favorites
import presets
import specifics
import stage
from decode import check
from player_text import save_bytes

SYSTEM = "s.1.0.cod26.txt"
ACCOUNT_FILES = tuple(n for n in stage.FILES if n != SYSTEM)
GAMES = ("cod.exe", "cod26.exe", "blackops7.exe")
INCOMING = "players.cod26-incoming"
SNAPSHOT = "cod26-snapshot-v1"
ACCOUNT = re.compile(r"[0-9]+")
SHARED = "0"
TRIAL = re.compile(r"trial-[A-Za-z0-9_]+")
FLAGS = "Changed by the game since last snapshot (read-only in this app, not part of your changes)"
RUNNING = "Call of Duty is running. Exit the game normally, then press Retry."
MOVED = "Your settings changed since the app opened. Retrieve current settings and rebuild."
ERRORS = (ValueError, KeyError, OSError, TypeError, OverflowError, struct.error, zipfile.BadZipFile)
ARCHIVED = re.compile(r"(\d{4}-\d\d-\d\d \d\d-\d\d-\d\d) - account ([0-9]+) - (.+)")
NAME = re.compile(r"[A-Za-z0-9][A-Za-z0-9 _\-().,'&+]{0,59}")
FOLDER_LIMIT = 32 << 20
FOLDER_MEMBERS = 5000
WHOLE = "Choose the whole players folder, the one that holds " + SYSTEM + "."
PROVENANCE = "cod26-backup-provenance-v1"
PROVENANCE_FILE = "provenance.json"
RECEIPTS = "backup-receipts"
PLAYERS_FORMAT = "cod26-players-v1"
RESTORE_NOTE = "Restore your as-is backup with no exempt settings."
IMPORT_FALLBACK = "Use Import for files that are not in this editor's archive."


class Busy(Exception):
    """The request conflicts with work in progress. Reported as HTTP 409."""


def message(error):
    if isinstance(error, OSError) and error.strerror:
        return error.strerror + (": " + str(error.filename) if error.filename else "")
    return str(error) or type(error).__name__


def now():
    return datetime.datetime.now()


def machine_identity():
    """Stable machine identity. Host names, GPU models and paths are not used."""
    try:
        if os.name == "nt":
            import winreg
            with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Cryptography") as key:
                value, _ = winreg.QueryValueEx(key, "MachineGuid")
            value = str(value).strip()
            return dict(kind="windows-machine-guid", id=value) if value else None
        for path in (Path("/etc/machine-id"), Path("/var/lib/dbus/machine-id")):
            if path.is_file():
                value = path.read_text(encoding="utf-8").strip()
                if value:
                    return dict(kind="machine-id", id=value)
    except OSError:
        return None
    return None


def user_identity():
    """Windows user SID, or the POSIX uid. Usernames alone are not used."""
    try:
        if os.name == "nt":
            import ctypes
            from ctypes import wintypes
            kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
            advapi32 = ctypes.WinDLL("advapi32", use_last_error=True)
            kernel32.GetCurrentProcess.restype = wintypes.HANDLE
            kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
            kernel32.LocalFree.argtypes = [wintypes.HLOCAL]
            advapi32.OpenProcessToken.argtypes = [wintypes.HANDLE, wintypes.DWORD, ctypes.POINTER(wintypes.HANDLE)]
            advapi32.OpenProcessToken.restype = wintypes.BOOL
            advapi32.GetTokenInformation.argtypes = [wintypes.HANDLE, ctypes.c_int, ctypes.c_void_p,
                                                     wintypes.DWORD, ctypes.POINTER(wintypes.DWORD)]
            advapi32.GetTokenInformation.restype = wintypes.BOOL
            advapi32.ConvertSidToStringSidW.argtypes = [ctypes.c_void_p, ctypes.POINTER(wintypes.LPWSTR)]
            advapi32.ConvertSidToStringSidW.restype = wintypes.BOOL
            token = wintypes.HANDLE()
            if not advapi32.OpenProcessToken(kernel32.GetCurrentProcess(), 0x0008, ctypes.byref(token)):
                return None
            try:
                needed = wintypes.DWORD()
                advapi32.GetTokenInformation(token, 1, None, 0, ctypes.byref(needed))
                if not needed.value:
                    return None
                buf = ctypes.create_string_buffer(needed.value)
                if not advapi32.GetTokenInformation(token, 1, buf, needed, ctypes.byref(needed)):
                    return None
                sid = ctypes.c_void_p.from_buffer_copy(buf.raw[:ctypes.sizeof(ctypes.c_void_p)]).value
                text = wintypes.LPWSTR()
                if not sid or not advapi32.ConvertSidToStringSidW(sid, ctypes.byref(text)):
                    return None
                try:
                    value = text.value
                finally:
                    kernel32.LocalFree(text)
                return dict(kind="windows-sid", id=value) if value else None
            finally:
                kernel32.CloseHandle(token)
        if hasattr(os, "getuid"):
            return dict(kind="posix-uid", id=str(os.getuid()))
    except (AttributeError, OSError, ValueError):
        return None
    return None


def current_identity():
    return dict(machine=machine_identity(), user=user_identity())


def identity_complete(identity):
    machine, user = (identity or {}).get("machine"), (identity or {}).get("user")
    return bool(isinstance(machine, dict) and machine.get("kind") and machine.get("id")
                and isinstance(user, dict) and user.get("kind") and user.get("id"))


def same_identity(recorded, current):
    return (identity_complete(recorded) and identity_complete(current)
            and recorded["machine"] == current["machine"] and recorded["user"] == current["user"])


# Files

def is_link(path):
    """Symlinks, junctions and mount points. Cloud placeholder files count as ordinary files."""
    st = os.lstat(path)
    surrogate = getattr(st, "st_reparse_tag", 0) & 0x20000000
    reparse = getattr(st, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    return stat.S_ISLNK(st.st_mode) or bool(reparse and surrogate)


def listing(root):
    """Sorted relative folders and files. Refuses links and special files anywhere in the tree."""
    check(root.is_dir() and not is_link(root), "not a plain folder: " + str(root))
    dirs, files = [], []

    def fail(error):
        raise error

    for top, subdirs, names in os.walk(root, onerror=fail):
        here = Path(top)
        for name in subdirs:
            check(not is_link(here / name), "link inside the players folder: " + str(here / name))
            dirs.append((here / name).relative_to(root).as_posix())
        for name in names:
            p = here / name
            check(not is_link(p) and stat.S_ISREG(os.lstat(p).st_mode),
                  "link or special file inside the players folder: " + str(p))
            files.append(p.relative_to(root).as_posix())
    return sorted(dirs), sorted(files)


def digest(path):
    h = hashlib.sha256()
    size = 0
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
            size += len(chunk)
    return dict(size=size, sha256=h.hexdigest(), mtime=os.stat(path).st_mtime_ns)


def inventory(root, files, tick=None):
    found = {}
    for rel in files:
        found[rel] = digest(root / rel)
        if tick:
            tick()
    return found


def same(a, b):
    def bare(x):
        return {k: (v["size"], v["sha256"]) for k, v in x.items()}
    return bare(a) == bare(b)


def copy_file(src, dst):
    shutil.copy2(src, dst, follow_symlinks=False)


def copy_tree(src, dst, dirs, files, tick=None):
    dst.mkdir()
    for rel in dirs:
        (dst / rel).mkdir(parents=True, exist_ok=True)
    for rel in files:
        copy_file(src / rel, dst / rel)
        if tick:
            tick()


def cross_device(error):
    return error.errno == errno.EXDEV or getattr(error, "winerror", None) == 17


def move_tree(src, dst, moved=lambda: None):
    """Rename, or copy, check and delete across volumes. moved() runs once dst is complete."""
    try:
        os.replace(src, dst)
    except OSError as e:
        if not cross_device(e):
            raise
    else:
        moved()
        return
    dirs, files = listing(src)
    expected = inventory(src, files)
    try:
        copy_tree(src, dst, dirs, files)
        check(same(inventory(dst, files), expected), "copy mismatch in " + str(dst))
    except BaseException:
        shutil.rmtree(dst, ignore_errors=True)
        raise
    moved()
    shutil.rmtree(src)


def remove(path):
    """Delete the app's own temporary folder. A link is removed without touching its target."""
    if not os.path.lexists(path):
        return
    if is_link(path) or not path.is_dir():
        try:
            os.unlink(path)
        except OSError:
            os.rmdir(path)
    else:
        shutil.rmtree(path)


def write_json(path, obj):
    temp = path.with_name(path.name + ".tmp")
    temp.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")
    os.replace(temp, path)


def fresh_dir(parent, name):
    parent.mkdir(parents=True, exist_ok=True)
    for n in range(1, 100):
        path = parent / (name if n == 1 else "%s (%d)" % (name, n))
        try:
            path.mkdir(mode=0o700)
            return path
        except FileExistsError:
            continue
    raise ValueError("too many folders named " + name)


def same_path(a, b):
    return bool(a and b) and os.path.normcase(os.path.abspath(str(a))) == os.path.normcase(os.path.abspath(str(b)))


def default_root():
    base = os.environ.get("LOCALAPPDATA")
    return Path(base) / "COD26-Editor" if base else Path.home() / ".cod26-editor"


# Discovery

def documents_folder():
    """The effective Documents folder, including OneDrive or other redirection."""
    if os.name != "nt":
        return None
    try:
        import ctypes
        from ctypes import wintypes
        import uuid

        class GUID(ctypes.Structure):
            _fields_ = [("a", wintypes.DWORD), ("b", wintypes.WORD), ("c", wintypes.WORD), ("d", ctypes.c_ubyte * 8)]

        folder = GUID.from_buffer_copy(uuid.UUID("FDD39AD0-238F-46AF-ADB4-6C85480369C7").bytes_le)
        known = ctypes.windll.shell32.SHGetKnownFolderPath
        known.argtypes = [ctypes.POINTER(GUID), wintypes.DWORD, wintypes.HANDLE, ctypes.POINTER(ctypes.c_void_p)]
        free = ctypes.windll.ole32.CoTaskMemFree
        free.argtypes = [ctypes.c_void_p]
        out = ctypes.c_void_p()
        result = known(ctypes.byref(folder), 0, None, ctypes.byref(out))
        try:
            return Path(ctypes.wstring_at(out.value)) if result == 0 and out.value else None
        finally:
            free(out)
    except (OSError, AttributeError, ValueError):
        return None


def candidates():
    found = []
    local, profile = os.environ.get("LOCALAPPDATA"), os.environ.get("USERPROFILE")
    if local:
        found.append(Path(local) / "Activision" / "Call of Duty" / "players")
    docs = documents_folder()
    if docs is None and os.name != "nt":
        docs = Path.home() / "Documents"
    if docs:
        found.append(docs / "Call of Duty" / "players")
    if profile:
        found.append(Path(profile) / "OneDrive" / "Documents" / "Call of Duty" / "players")
    unique = {}
    for p in found:
        unique.setdefault(os.path.normcase(os.path.abspath(str(p))), p)
    return list(unique.values())


def accounts(root):
    """Numeric account folders holding all eleven account stores, under a root with the system text."""
    try:
        if not root.is_dir() or is_link(root) or not (root / SYSTEM).is_file():
            return []
        return sorted(p.name for p in root.iterdir()
                      if ACCOUNT.fullmatch(p.name) and p.is_dir() and not is_link(p)
                      and all((p / n).is_file() for n in ACCOUNT_FILES))
    except OSError:
        return []


def incomplete_profile_error(roots):
    """Explain discovery failure without exposing account IDs or accepting partial stores."""
    closest = None
    for root in roots:
        try:
            if not root.is_dir() or is_link(root) or not (root / SYSTEM).is_file():
                continue
            for folder in root.iterdir():
                if not ACCOUNT.fullmatch(folder.name) or not folder.is_dir() or is_link(folder):
                    continue
                missing = tuple(n for n in ACCOUNT_FILES if not (folder / n).is_file())
                # Ignore complete profiles and folders containing no COD26 account stores.
                if 0 < len(missing) < len(ACCOUNT_FILES):
                    if closest is None or (len(missing), missing) < (len(closest), closest):
                        closest = missing
        except OSError:
            continue
    if closest is None:
        return ""
    message = ("Found an incomplete COD26 player profile. Missing required files: " +
               ", ".join(closest) + ". Open Call of Duty and save the corresponding settings, "
               "then exit normally and press Retry.")
    if "colorpreset.cod26.2.cdb" in closest:
        message += " For the color preset, try saving a custom preset in the game's color customization settings."
    return message


def discover(override=None):
    if override is not None:
        root = Path(override)
        found = accounts(root)
        if not found:
            check(False, incomplete_profile_error([root]) or
                  ("No COD26 account settings found in " + str(override) +
                   ". Pass the players folder that holds " + SYSTEM + "."))
        return [(root, a) for a in found]
    return [(root, a) for root in candidates() for a in accounts(root)]


def activity(root, account):
    """Newest account store write, then newest write of any file in the account folder."""
    folder = root / account
    try:
        stores = max(os.stat(folder / n).st_mtime for n in ACCOUNT_FILES)
        anything = max((p.stat().st_mtime for p in folder.iterdir() if p.is_file()), default=stores)
        return stores, anything
    except OSError:
        return 0.0, 0.0


# Account names. Best effort and read-only. Any failure leaves the fallback label.

STEAM_BASE = 76561197960265728


def vdf(text):
    """Minimal Valve KeyValues reader: nested dicts of strings."""
    stack, key = [{}], None
    for value, brace in re.findall(r'"((?:[^"\\]|\\.)*)"|([{}])', text):
        if brace == "{":
            inner = {}
            stack[-1][key] = inner
            stack.append(inner)
            key = None
        elif brace == "}":
            if len(stack) > 1:
                stack.pop()
            key = None
        elif key is None:
            key = value
        else:
            stack[-1][key] = re.sub(r"\\(.)", r"\1", value)
            key = None
    return stack[0]


def steam_path():
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
            return Path(winreg.QueryValueEx(k, "SteamPath")[0])
    except (ImportError, OSError):
        return None


def steam_names(steam):
    """SteamID64 and 32-bit account ID -> persona name from config/loginusers.vdf."""
    try:
        users = vdf((Path(steam) / "config" / "loginusers.vdf").read_text(encoding="utf-8", errors="replace"))
        found = {}
        for sid, info in (users.get("users") or {}).items():
            name = isinstance(info, dict) and (info.get("PersonaName") or info.get("AccountName"))
            if name and sid.isdigit():
                found[sid] = name
                found[str(int(sid) - STEAM_BASE)] = name
        return found
    except (OSError, ValueError, AttributeError, TypeError):
        return {}


def battle_tags(local):
    """Battle.net login cache: account ID -> BattleTag. Opened read-only."""
    try:
        import sqlite3
        path = Path(local) / "Battle.net" / "CachedData.db"
        if not path.is_file():
            return {}
        con = sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=1)
        try:
            rows = con.execute("SELECT battle_tag, account_id_lo FROM login_cache").fetchall()
        finally:
            con.close()
        return {str(lo): tag for tag, lo in rows if isinstance(tag, str) and tag.strip() and isinstance(lo, int)}
    except Exception:
        return {}


def mask(email):
    user, _, domain = email.partition("@")
    return user[:1] + "***@" + domain


def battle_net_email(account, appdata, local):
    """Only when the single saved login can be tied to this one Battle.net account folder."""
    try:
        folders = [p.name for p in (Path(local) / "Battle.net" / "Account").iterdir() if p.is_dir()]
        config = json.loads((Path(appdata) / "Battle.net" / "Battle.net.config").read_text(encoding="utf-8"))
        saved = [s.strip() for s in str(config["Client"]["SavedAccountNames"]).split(",") if s.strip()]
        if folders == [account] and len(saved) == 1 and "@" in saved[0]:
            return "Battle.net: " + mask(saved[0])
    except (OSError, ValueError, KeyError, TypeError):
        pass
    return None


def account_names(ids):
    """Folder ID -> display name: Steam persona, BattleTag, then a masked Battle.net login."""
    names = {}
    try:
        local, appdata = os.environ.get("LOCALAPPDATA"), os.environ.get("APPDATA")
        steam = steam_path()
        known = steam_names(steam) if steam else {}
        tags = battle_tags(local) if local else {}
        for account in ids:
            name = known.get(account) or tags.get(account)
            if not name and local and appdata:
                name = battle_net_email(account, appdata, local)
            if name:
                names[account] = name
    except Exception:
        pass
    return names


def ranked(override=None):
    """Every account found, most recently active first, with labels and opaque IDs."""
    found = discover(override)
    counts = Counter(a for _, a in found)
    names = account_names(sorted(counts))
    entries = []
    for i, (root, account) in enumerate(found):
        stores, anything = activity(root, account)
        last = datetime.datetime.fromtimestamp(stores).astimezone()
        name = names.get(account) or "Account ending " + account[-4:]
        label = "%s · last played %s" % (name, last.strftime("%Y-%m-%d %H:%M"))
        unique = counts[account] == 1
        entries.append(dict(id=account if unique else "%s-%d" % (account, i), root=root, account=account, name=name,
                            label=label if unique else label + " (" + str(root) + ")",
                            last_active=last.isoformat(timespec="seconds"), rank=(stores, anything)))
    entries.sort(key=lambda e: e["rank"], reverse=True)
    return entries


def game_running():
    try:
        if os.name == "nt":
            out = subprocess.run(["tasklist", "/fo", "csv", "/nh"], capture_output=True, text=True, errors="replace",
                                 check=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout.lower()
            return [g for g in GAMES if '"' + g + '"' in out]
        out = subprocess.run(["ps", "-A", "-o", "comm="], capture_output=True, text=True, errors="replace",
                             check=True).stdout.lower()
        names = {os.path.basename(line.strip()) for line in out.splitlines()}
        return [g for g in GAMES if g in names]
    except (OSError, subprocess.CalledProcessError) as e:
        raise ValueError("Cannot check whether Call of Duty is running: " + message(e)) from e


def open_path(path):
    if os.name == "nt":
        subprocess.Popen('explorer /select,"%s"' % path)
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])


def store_paths(account):
    """Relative path in the players folder -> store name."""
    return {(n if n == SYSTEM else account + "/" + n): n for n in stage.FILES}


def read_stores(root, account):
    data = {}
    for rel, name in store_paths(account).items():
        raw = (root / rel).read_bytes()
        check(0 < len(raw) <= stage.MAX, "unexpected size for " + rel)
        data[name] = raw
    return data


def load_state(data_root):
    try:
        state = json.loads((data_root / "state.json").read_text(encoding="utf-8"))
        return state if isinstance(state, dict) else {}
    except (OSError, ValueError):
        return {}


def is_ids(ids):
    return isinstance(ids, list) and all(isinstance(i, str) for i in ids)


def load_marks(path, name, valid):
    """The user's saved list by account. A file that cannot be read is reported, never replaced."""
    if not path.exists():
        return {}
    try:
        saved = json.loads(path.read_text(encoding="utf-8"))
    except ValueError:
        saved = None
    check(isinstance(saved, dict) and all(valid(entry) for entry in saved.values()),
          "The saved " + name + " list could not be read. It was left unchanged: " + str(path))
    return saved


def load_pins(path):
    return load_marks(path, "Experimental", is_ids)


def load_stars(path):
    """Quick Settings changes: settings the user added, and in-game favorites the user removed."""
    return load_marks(path, "Quick Settings", lambda entry: isinstance(entry, dict) and
                      set(entry) == {"added", "removed"} and all(map(is_ids, entry.values())))


def reconcile_quick_stars(data_root, account, seeds):
    """Drop editor-only removals for settings the game still favorites on this retrieve."""
    path = data_root / "stars.json"
    if not path.is_file():
        return
    try:
        saved = load_stars(path)
    except ValueError:
        return
    mine = saved.get(account)
    if not isinstance(mine, dict):
        return
    keep = set(seeds)
    removed = [sid for sid in mine.get("removed", ()) if sid not in keep]
    if removed == list(mine.get("removed", ())):
        return
    saved[account] = dict(mine, removed=removed)
    write_json(path, saved)


def history(data_root, account, live):
    """Complete snapshots for this account and players folder, newest first."""
    found = []
    folder = data_root / "snapshots"
    if not folder.is_dir():
        return found
    for path in sorted(folder.iterdir(), key=lambda p: p.name, reverse=True):
        try:
            manifest = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
            if (manifest.get("format") == SNAPSHOT and manifest.get("account") == account
                    and same_path(manifest.get("live"), live) and (path / "input.zip").is_file()
                    and (path / "players").is_dir()):
                found.append((path, manifest))
        except (OSError, ValueError, AttributeError):
            continue
    return found


# Archived players folders and whole-folder ZIPs

def archive_entries(data_root):
    """Backups and pre-swap copies that hold a complete players folder, newest first."""
    folder = data_root / "archive"
    found = []
    try:
        if not folder.is_dir() or is_link(folder):
            return found
        paths = sorted(folder.iterdir(), key=lambda p: p.name, reverse=True)
    except OSError:
        return found
    for path in paths:
        held = accounts(path / "players")
        if held:
            match = ARCHIVED.fullmatch(path.name)
            found.append(dict(id=path.name, label=match.group(3) if match else path.name,
                              created=match.group(1) if match else None, accounts=held))
    return found


def integrity_of(players):
    dirs, files = listing(players)
    found = inventory(players, files)
    return dict(dirs=dirs, files={rel: dict(size=found[rel]["size"], sha256=found[rel]["sha256"]) for rel in files})


# codk word after the magic: header-only (0), short tail (1), or 288-byte payload (0x000c0001).
KEYBIND_VERSIONS = {0, 1, 0x000C0001}


def keybind_header_ok(raw):
    check(len(raw) >= 9 and raw[:4] == b"codk", "Unsupported keybind file.")
    version, = struct.unpack("<I", raw[4:8])
    check(version in KEYBIND_VERSIONS, "Unsupported keybind version.")


def schema_of(data):
    """Record identities and descriptors. Used only to judge format compatibility."""
    found = {}
    for name in stage.PROFILES + stage.TEXTS:
        rows, _ = stage.parse_store(name, data[name])
        for row in rows:
            found[stage.identity(row)] = (row.get("A"), row.get("B"), row.get("tag"), row.get("scope"))
    for name in stage.EXTRA:
        # Compare the CDB schema ID, never the changing payload CRC. Observed
        # codk headers can carry no payload or an opaque tail; never decode it.
        raw = data[name]
        if name.endswith(".kb"):
            keybind_header_ok(raw)
        else:
            found[name] = raw[19:27]
    return found


def parse_players(players, account):
    stores = read_stores(players, account)
    for name in stage.FILES:
        stage.parse_store(name, stores[name])
    return stores


def provenance_record(players, account, kind, live, identity=None):
    identity = current_identity() if identity is None else identity
    held = accounts(players)
    return dict(format=PROVENANCE, kind=kind, created=now().isoformat(timespec="seconds"),
                account=account, accounts=held, live=str(live) if live else None,
                game=dict(title="cod26", format=PLAYERS_FORMAT, stores=list(stage.FILES)),
                machine=identity.get("machine"), user=identity.get("user"),
                complete=identity_complete(identity) and account in held,
                integrity=integrity_of(players), source="cod26-editor")


def receipt_path(data_root, name):
    # Local app state, separate from portable archives. A copied or renamed
    # archive cannot vouch for itself. The app data directory must stay private.
    return Path(data_root) / RECEIPTS / (stage.fingerprint(name.encode("utf-8")) + ".json")


def write_provenance(archive, players, account, kind, live):
    sidecar = archive / PROVENANCE_FILE
    write_json(sidecar, provenance_record(players, account, kind, live))
    receipt = receipt_path(archive.parent.parent, archive.name)
    receipt.parent.mkdir(mode=0o700, exist_ok=True)
    check(not is_link(receipt.parent), "Invalid receipt directory.")
    write_json(receipt, dict(archive=archive.name, sha256=stage.fingerprint(sidecar.read_bytes())))


def archive_provenance(data_root, name):
    sidecar = Path(data_root) / "archive" / name / PROVENANCE_FILE
    receipt = receipt_path(data_root, name)
    try:
        if (not sidecar.is_file() or is_link(sidecar) or not receipt.is_file()
                or is_link(receipt.parent) or is_link(receipt)):
            return None
        raw = sidecar.read_bytes()
        if json.loads(receipt.read_text(encoding="utf-8")) != dict(archive=name, sha256=stage.fingerprint(raw)):
            return None
        data = json.loads(raw.decode("utf-8"))
        return data if isinstance(data, dict) else None
    except (OSError, ValueError, RecursionError):
        return None


def restore_request(request):
    return isinstance(request, dict) and set(request) == {"restore"} and isinstance(request.get("restore"), str)


def restore_eligibility(session, data_root, name):
    """Any players folder in this app's archive is a known local backup."""
    reasons, warnings = [], []
    other = []
    fallback = "import"
    archive = Path(data_root) / "archive" / name
    players = archive / "players"
    try:
        check(isinstance(name, str) and name in {e["id"] for e in archive_entries(data_root)},
              "That backup is no longer in the archive.")
        check(players.is_dir() and not is_link(archive) and not is_link(players),
              "That backup folder is incomplete.")
        held = accounts(players)
        other = [a for a in held if a != session.account]
        if other:
            warnings.append("This backup also holds other account folders. Those stay as they are on this PC.")
        if session.account not in held:
            reasons.append("This backup does not contain the current player account folder.")
    except ERRORS as e:
        reasons.append(message(e))
    eligible = not reasons
    if eligible:
        fallback = None
    elif not reasons:
        reasons.append(IMPORT_FALLBACK)
    return dict(archive=name, account=session.account, eligible=eligible, restorable=eligible,
                fallback=fallback, source="local_archive", checks={}, reasons=reasons,
                reason=None if eligible else (reasons[0] if reasons else IMPORT_FALLBACK),
                warnings=warnings, other_accounts=other, live_only_accounts=[],
                import_available=True)


def restore_changes(before, after):
    changed = []
    try:
        old, new = editor.records(before), editor.records(after)
    except ERRORS:
        return changed
    if old.keys() != new.keys():
        return changed
    for sid, row in old.items():
        nxt = new[sid]
        if row["raw_le"] != nxt["raw_le"]:
            changed.append(dict(id=sid, before=stage.display(row), stored=stage.display(nxt)))
    return changed


def restore_changes_text(session, trial, archive_id, changes, files):
    lines = ["COD26 backup restoration", "",
             "Created:          " + now().strftime("%Y-%m-%d %H:%M:%S"),
             "Computer:         " + (platform.node() or "unknown"),
             "Account:          " + ("%s (folder %s)" % (session.name, session.account) if session.name
                                     else session.account or ""),
             "Live players:     " + str(session.live),
             "Source snapshot:  " + session.source,
             "Archive:          " + archive_id,
             "Trial:            " + trial, "",
             RESTORE_NOTE, "",
             "Archived files restored (%d)" % len(files)]
    for rel, status in files:
        lines.append("  %s  %s" % (status, rel))
    lines += ["", "Record differences (%d)" % len(changes)]
    for c in changes:
        info = session.model["controls"].get(c["id"], {})
        lines += ["", "  " + info.get("name", c["id"]),
                  "    %s -> %s" % (c["before"], c["stored"])]
    return "\n".join(lines) + "\n"


def other_account_dirs(players, account):
    # Preserve incomplete and older numeric account folders too.
    return sorted(p.name for p in players.iterdir() if ACCOUNT.fullmatch(p.name)
                  and p.name != account and p.is_dir() and not is_link(p))


def compose_restore(snapshot, archive, dest, account):
    """Copy the archived players folder, then put back every other account from the snapshot."""
    dirs, files = listing(archive)
    copy_tree(archive, dest, dirs, files)
    keep = set(other_account_dirs(snapshot, account))
    present = set(other_account_dirs(dest, account))
    for name in sorted(present - keep):
        shutil.rmtree(dest / name)
    for name in sorted(keep):
        target = dest / name
        if target.exists():
            shutil.rmtree(target)
        src = snapshot / name
        od, of = listing(src)
        copy_tree(src, target, od, of)
    return listing(dest)


def folder_zip(players):
    dirs, files = listing(players)
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in dirs:
            z.writestr("players/" + rel + "/", b"")
        for rel in files:
            z.writestr("players/" + rel, (players / rel).read_bytes())
    return stream.getvalue()


def pick(held, prefer):
    if prefer in held:
        return prefer
    check(len(held) == 1, "This players folder holds %d accounts. Keep only one account folder." % len(held))
    return held[0]


def parse_players_zip(z, prefer=None, read=False):
    """Validate a players-folder ZIP. Optionally read the twelve COD26 stores."""
    infos = z.infolist()
    check(len(infos) <= FOLDER_MEMBERS and sum(i.file_size for i in infos) <= FOLDER_LIMIT,
          "That ZIP is too large for a players folder.")
    files = {}
    for info in infos:
        name = info.filename
        check("\\" not in name and ":" not in name and not name.startswith("/")
              and all(p not in ("", ".", "..") for p in name.rstrip("/").split("/")),
              "Unsupported path in the ZIP: " + name)
        if not info.is_dir():
            check(name not in files, "Duplicate file in the ZIP: " + name)
            files[name] = info
    roots = [n[:-len(SYSTEM)] for n in files if n == SYSTEM or n.endswith("/" + SYSTEM)]
    check(len(roots) == 1 and all(n.startswith(roots[0]) for n in files), WHOLE)
    root = roots[0]
    tops = {n[len(root):].split("/", 1)[0] for n in files if "/" in n[len(root):]}
    held = sorted(a for a in tops if ACCOUNT.fullmatch(a)
                  and all(root + a + "/" + n in files for n in ACCOUNT_FILES))
    check(held, "No COD26 account folder found. " + WHOLE)
    account = pick(held, prefer)
    stores = {}
    for rel, name in store_paths(account).items():
        info = files[root + rel]
        check(0 < info.file_size <= stage.MAX and not info.flag_bits & 1
              and info.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED),
              "Unsupported file in the ZIP: " + info.filename)
        if read:
            stores[name] = z.read(info)
    return account, stores


def read_players_zip(raw, prefer=None):
    """Account and the twelve stores from a ZIP of a whole players folder. Nothing is extracted."""
    check(0 < len(raw) <= FOLDER_LIMIT, "That file is empty or too large for a players folder.")
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        return parse_players_zip(z, prefer, read=True)


def downloads_dirs():
    dirs = []
    home = Path.home()
    for candidate in (home / "Downloads",):
        if candidate.is_dir():
            dirs.append(candidate.resolve())
    for key in ("OneDrive", "OneDriveCommercial"):
        base = os.environ.get(key)
        if not base:
            continue
        candidate = Path(base) / "Downloads"
        if candidate.is_dir():
            resolved = candidate.resolve()
            if resolved not in dirs:
                dirs.append(resolved)
    return dirs


def accepts_import_zip(raw, prefer=None):
    kind = import_zip_kind_path(None, prefer, raw=raw)
    return kind


def import_zip_kind_path(path, prefer=None, raw=None):
    try:
        if raw is None:
            st = path.stat()
            if st.st_size <= 0 or st.st_size > FOLDER_LIMIT:
                return None
        elif not (0 < len(raw) <= FOLDER_LIMIT):
            return None
        source = path if raw is None else io.BytesIO(raw)
        with zipfile.ZipFile(source) as z:
            if presets.SHARE_FILE in z.namelist():
                if raw is None:
                    with path.open("rb") as stream:
                        body = stream.read(FOLDER_LIMIT + 1)
                    if len(body) > FOLDER_LIMIT:
                        return None
                else:
                    body = raw
                try:
                    if presets.read_share_sheet(body) is not None:
                        return "share"
                except ValueError:
                    return None
            parse_players_zip(z, prefer, read=False)
            return "players"
    except ERRORS + (RuntimeError, EOFError, zipfile.LargeZipFile, zlib.error):
        return None


IMPORT_SCAN_LIMIT = 40


def download_source(path, info):
    """Distinguish same-named downloads without sending local paths to the page."""
    version = str((info.st_mtime_ns, info.st_size)).encode()
    return stage.fingerprint(os.fsencode(path) + b"\0" + version)


def scan_import_downloads(limit=IMPORT_SCAN_LIMIT, prefer=None):
    pending = []
    seen = set()
    for folder in downloads_dirs():
        try:
            for path in folder.glob("*.zip"):
                try:
                    if is_link(path) or not path.is_file():
                        continue
                    st = path.stat()
                except OSError:
                    continue
                key = os.path.normcase(str(path))
                if key in seen:
                    continue
                seen.add(key)
                if 0 < st.st_size <= FOLDER_LIMIT:
                    pending.append((st, path))
        except OSError:
            continue
    pending.sort(key=lambda item: item[0].st_mtime_ns, reverse=True)
    found = []
    for st, path in pending:
        kind = import_zip_kind_path(path, prefer)
        if not kind:
            continue
        try:
            stamp = datetime.datetime.fromtimestamp(st.st_mtime)
        except (ValueError, OverflowError, OSError):
            continue
        found.append(dict(file=path.name, source=download_source(path, st), modified=stamp.strftime("%Y-%m-%d %H:%M"),
                          kind=kind, label="Shared settings" if kind == "share" else "Players folder"))
        if len(found) >= limit:
            break
    return found


def read_import_download_bytes(name, source=None, prefer=None):
    check(isinstance(name, str) and name.lower().endswith(".zip") and not any(c in name for c in "/\\:\0")
          and (source is None or isinstance(source, str)), "Invalid import file name.")
    matches = []
    for folder in downloads_dirs():
        path = folder / name
        try:
            if is_link(path) or not path.is_file() or path.resolve().parent != folder.resolve():
                continue
            info = path.stat()
            if source is None or download_source(path, info) == source:
                matches.append((path, info))
        except OSError:
            continue
    check(len(matches) == 1, "That ZIP moved, changed or has a duplicate. Reopen Import or choose a ZIP.")
    path, info = matches[0]
    check(0 < info.st_size <= FOLDER_LIMIT, "That ZIP is empty or too large.")
    with path.open("rb") as stream:
        raw = stream.read(FOLDER_LIMIT + 1)
    check(len(raw) == info.st_size and accepts_import_zip(raw, prefer), "That ZIP is not a compatible settings file.")
    return raw


def players_zip(session, stores, folder=None):
    """The retrieved players folder as a ZIP, with its COD26 stores replaced by stores."""
    if folder is not None:
        return folder_zip(folder)
    source, paths = session.snapshot / "players", store_paths(session.account)
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
        for rel in session.manifest["dirs"]:
            z.writestr("players/" + rel + "/", b"")
        for rel in sorted(session.manifest["files"]):
            z.writestr("players/" + rel, stores[paths[rel]] if rel in paths else (source / rel).read_bytes())
    raw = stream.getvalue()
    check(read_players_zip(raw, session.account) == (session.account, stores), "The players folder ZIP did not verify.")
    return raw


def shared_zip(stores, exclusions=()):
    """Export only validated portable menu assignments, never the surrounding files."""
    return presets.share_zip(editor.model(stores), editor.records(stores), exclusions)


# Snapshot and session

def check_zip(archive, tree, account, hashes, tick):
    with zipfile.ZipFile(archive) as z:
        check(Counter(z.namelist()) == Counter(stage.FILES), "input.zip must hold exactly the twelve COD26 stores")
        for rel, name in store_paths(account).items():
            raw = z.read(name)
            check(raw == (tree / rel).read_bytes() and hashlib.sha256(raw).hexdigest() == hashes[rel]["sha256"],
                  "input.zip member differs from the backup: " + name)
            tick()


def reusable(job, path, manifest, dirs, files, current, account):
    if manifest.get("dirs") != dirs or not same(manifest.get("files", {}), current):
        return False
    try:
        job.say("Checking saved snapshot")
        job.plan(job.step + len(files) + 2 * len(stage.FILES) + 2)
        check(listing(path / "players") == (dirs, files), "snapshot file list changed")
        check(same(inventory(path / "players", files, job.tick), current), "snapshot copy changed")
        check_zip(path / "input.zip", path / "players", account, current, job.tick)
        return True
    except ERRORS:
        return False


def game_flags(model, before, after):
    """Records the game changed that cannot be edited here or in game."""
    placed = {sid for page in model["pages"] for sid in page["ids"]}
    old, new = editor.records(before), editor.records(after)
    found = []
    for sid, row in new.items():
        info = model["controls"].get(sid)
        if not info or info["access"] != "READ ONLY" or "trial" in info or sid in placed:
            continue
        prior = old.get(sid)
        if prior is not None and prior["raw_le"] == row["raw_le"]:
            continue
        shown = [None if r is None else str(r["value"] if r["kind"] == "text" else stage.display(r))
                 for r in (prior, row)]
        found.append(dict(file=info["file"], key=info["key"], name=info["name"], old=shown[0], new=shown[1]))
    return found


def baseline(data_root, account, live, current, snapshots):
    swap = load_state(data_root).get("last_swap")
    if isinstance(swap, dict) and swap.get("account") == account and same_path(swap.get("live"), live) \
            and swap.get("players") and Path(swap["players"]).is_dir():
        try:
            return "last swapped-in config " + swap["players"], read_stores(Path(swap["players"]), account)
        except ERRORS:
            pass
    for path, _ in snapshots:
        if not same_path(path, current):
            try:
                return "previous snapshot " + str(path), read_stores(path / "players", account)
            except ERRORS:
                continue
    return None, None


class Session:
    def __init__(self, data, donor, root, *, model=None, live=None, account=None, snapshot=None,
                 manifest=None, flags=(), compared=None, source="copied ZIP", accounts=(), selected=None):
        self.data, self.donor, self.root = data, donor, Path(root)
        self.model = model if model is not None else editor.model(data, donor)
        self.live, self.account, self.snapshot, self.manifest = live, account, snapshot, manifest
        self.flags, self.compared, self.source = list(flags), compared, source
        self.accounts, self.selected = list(accounts), selected
        entry = next((e for e in self.accounts if e["id"] == selected), {})
        self.label, self.name = entry.get("label"), entry.get("name")
        self.swapped = False
        self.restore_trials = {}
        # The last verified live draft is bound to this account and session. No trial exists yet.
        self.verified = None

    def state(self, pins=(), stars=None):
        accounts = [dict(id=e["id"], label=e["label"], last_active=e["last_active"], selected=e["id"] == self.selected)
                    for e in self.accounts]
        live = dict(mode="live" if self.live else "zip", players=str(self.live) if self.live else None,
                    account=self.account, account_label=self.label, accounts=accounts,
                    snapshot=str(self.snapshot) if self.snapshot else None,
                    can_swap=bool(self.live) and not self.swapped, game_flags=len(self.flags))
        stars = dict(stars or dict(added=[], removed=[]), seeds=favorites.seeds(self.model))
        return stage.canonical(dict(self.model, live=live, pins=list(pins), stars=stars)).encode()


def capture(job, data_root, live, account, accounts=(), selected=None):
    """Reuse the newest matching snapshot or back up the whole tree, then parse the stores."""
    job.say("Reading your players folder")
    dirs, files = listing(live)
    stores = store_paths(account)
    check(set(stores) <= set(files), "COD26 stores missing in " + str(live))
    count = len(stage.FILES)
    job.plan(len(files) + 2 * count + 2)
    current = inventory(live, files, job.tick)
    known = history(data_root, account, live)
    path = known[0][0] if known and reusable(job, known[0][0], known[0][1], dirs, files, current, account) else None
    if path is None:
        path = fresh_dir(data_root / "snapshots", now().strftime("%Y%m%d-%H%M%S") + "-" + account)
        try:
            job.plan(job.step + 3 * len(files) + 2 * count + 2)
            job.say("Backing up your players folder")
            copy_tree(live, path / "players", dirs, files, job.tick)
            job.say("Checking nothing changed during the backup")
            after = inventory(live, files, job.tick)
            check(listing(live) == (dirs, files) and same(after, current)
                  and all(after[k]["mtime"] == current[k]["mtime"] for k in files),
                  "Your players folder changed while it was being copied. Make sure the game is closed, "
                  "then press Retry.")
            check(same(inventory(path / "players", files, job.tick), current),
                  "The backup copy does not match your players folder.")
            job.say("Writing input ZIP")
            with zipfile.ZipFile(path / "input.zip", "x", zipfile.ZIP_DEFLATED) as z:
                for rel, name in stores.items():
                    z.write(path / "players" / rel, name)
            check_zip(path / "input.zip", path / "players", account, current, job.tick)
            identity = current_identity()
            write_json(path / "manifest.json", dict(format=SNAPSHOT, account=account, live=str(live),
                                                    created=now().isoformat(timespec="seconds"),
                                                    dirs=dirs, files=current, machine=identity.get("machine"),
                                                    user=identity.get("user")))
        except BaseException:
            try:
                os.replace(path, path.with_name(path.name + "-failed"))
            except OSError:
                pass
            raise
        known = history(data_root, account, live)
    manifest = json.loads((path / "manifest.json").read_text(encoding="utf-8"))
    job.say("Reading COD26 stores")
    data = stage.read_snapshot(path / "input.zip")[1]
    for name in stage.FILES:
        stage.parse_store(name, data[name])
        job.tick()
    job.say("Comparing with previous settings")
    model = editor.model(data)
    reconcile_quick_stars(data_root, account, favorites.seeds(model))
    compared, before = baseline(data_root, account, live, path, known)
    try:
        flags = game_flags(model, before, data) if before else []
    except ERRORS:
        compared, flags = (compared or "") + " (could not be read)", []
    job.tick()
    job.say("Building settings model")
    root = fresh_dir(data_root / "sessions", now().strftime("%Y%m%d-%H%M%S"))
    save_bytes(root / editor.READING, editor.menu_text(model).encode())
    state = load_state(data_root)
    state["last_snapshot"] = path.name
    write_json(data_root / "state.json", state)
    job.tick()
    return Session(data, None, root, model=model, live=live, account=account, snapshot=path,
                   manifest=manifest, flags=flags, compared=compared, source=str(path),
                   accounts=accounts, selected=selected)


# Build output

def emit_players(session, dest, staged):
    """Whole snapshot tree with only the differing COD26 stores replaced."""
    source = session.snapshot / "players"
    stores = store_paths(session.account)
    dirs, files = session.manifest["dirs"], sorted(session.manifest["files"])
    copy_tree(source, dest, dirs, [f for f in files if f not in stores])
    for rel, name in stores.items():
        if staged[name] == (source / rel).read_bytes():
            copy_file(source / rel, dest / rel)
        else:
            save_bytes(dest / rel, staged[name])
    check(listing(dest) == (dirs, files), "generated folder has a different file list")
    for rel in files:
        expected = staged[stores[rel]] if rel in stores else (source / rel).read_bytes()
        check((dest / rel).read_bytes() == expected, "generated file differs: " + rel)


def span(row):
    return "%d-%d" % (row["offset"], row["offset"] + row["length"] - 1)


def changes_text(session, trial, changes, staged):
    before, after = editor.records(session.data), editor.records(staged)
    na = "not applicable (copied ZIP)"
    lines = ["COD26 settings change log", "",
             "Created:          " + now().strftime("%Y-%m-%d %H:%M:%S"),
             "Computer:         " + (platform.node() or "unknown"),
             "Account:          " + ("%s (folder %s)" % (session.name, session.account) if session.name
                                     else session.account or na),
             "Live players:     " + (str(session.live) if session.live else na),
             "Source snapshot:  " + session.source,
             "Trial:            " + trial, "",
             "Your changes (%d)" % len(changes)]
    for c in changes:
        info = session.model["controls"].get(c["id"], {})
        old, new = before.get(c["id"]), after.get(c["id"])
        lines += ["", "  " + info.get("name", c["id"]),
                  "    File %s, key %s, section %s, type %s" % (info.get("file"), info.get("key"),
                                                               info.get("section"), info.get("kind")),
                  "    %s -> %s" % (c["before"], c["stored"])]
        if old and new and "offset" in old:
            where = "    Bytes " + span(old) + ("" if span(old) == span(new) else " (now " + span(new) + ")")
            lines.append(where + (", line %d" % old["line"] if "line" in old else ""))
    lines += ["", FLAGS]
    if session.compared is None:
        lines.append("  No earlier settings to compare with.")
    else:
        lines.append("  Compared with " + session.compared)
        lines.append("  None." if not session.flags else "  %d records:" % len(session.flags))
    for f in session.flags:
        lines.append("  %s (%s, %s): %s -> %s" % (f["name"], f["file"], f["key"],
                                                  "absent" if f["old"] is None else f["old"], f["new"]))
    return "\n".join(lines) + "\n"


# Verification

def check_current(session):
    """Protect the destination and its snapshot, including files outside the twelve stores."""
    dirs, files = session.manifest["dirs"], sorted(session.manifest["files"])
    for root in (session.live, session.snapshot / "players"):
        check(listing(root) == (dirs, files) and same(inventory(root, files), session.manifest["files"]), MOVED)


def trusted_restore(session, folder, sheet):
    """Bind replay to the session's staged trial. Never take a source path from an editable plan."""
    binding = session.restore_trials.get(folder.name)
    check(binding is not None and sheet == binding[0], "Unknown or changed backup trial.")
    plan, root = binding
    name = plan["request"]["restore"]
    check(restore_eligibility(session, root, name)["eligible"], "Backup is no longer eligible.")
    check_current(session)
    return root / "archive" / name / "players"


def check_draft_records(session, request, out):
    """Check the same record boundaries for the in-memory preview and the install candidate."""
    wanted = {sid for group in ("edits", "copies", "experimental", "choices", "companions")
              for sid in request.get(group, ())}
    before, after = editor.records(session.data), editor.records(out)
    check(before.keys() == after.keys(), "record list changed")
    changed = {sid for sid, row in before.items() if row["raw_le"] != after[sid]["raw_le"]}
    wanted.update(editor.paired_tokens(before, request.get("edits", {})))
    check(changed == wanted, "%d records changed but %d were requested" % (len(changed), len(wanted)))
    check(all(session.data[n] == out[n] for n in stage.EXTRA), "a container store changed")


def verification(session, folder):
    """Ordered (label, check) pairs: replay, staged members, full tree and record diff."""
    sheet = stage.load_sheet(folder / "plan.json")
    request = sheet["request"]
    restoring = restore_request(request)
    check(restoring == (folder.name in session.restore_trials), "Unknown or changed backup trial.")
    archive = trusted_restore(session, folder, sheet) if restoring else None
    checks = list(editor.verification(session.data, session.donor, folder, restore_source=archive))
    cache = {}

    def staged():
        if "data" not in cache:
            cache["data"] = stage.read_snapshot(folder / "staged.zip")[1]
        return cache["data"]

    if session.live:
        players = folder / "players"
        stores = store_paths(session.account)
        if restoring:
            source = archive
            snapshot = session.snapshot / "players"
            others = set(other_account_dirs(snapshot, session.account))
            archived_others = set(other_account_dirs(source, session.account))
            archive_dirs, archive_files = listing(source)
            snap_dirs, snap_files = listing(snapshot)
            dirs = sorted({d for d in archive_dirs if d.split("/", 1)[0] not in archived_others}
                          | {d for d in snap_dirs if d.split("/", 1)[0] in others})
            files = sorted({f for f in archive_files if f.split("/", 1)[0] not in archived_others}
                           | {f for f in snap_files if f.split("/", 1)[0] in others})

            def tree():
                check(listing(players) == (dirs, files),
                      "the generated folder's file list differs from the restoration copy")

            checks.append(("Generated folder matches the archived backup", tree))
            for rel in files:
                def one(rel=rel):
                    raw = (players / rel).read_bytes()
                    if rel in stores:
                        check(raw == staged()[stores[rel]] == (source / rel).read_bytes(),
                              rel + " differs from staged.zip")
                    elif rel.split("/", 1)[0] in others:
                        check(raw == (snapshot / rel).read_bytes(), rel + " would overwrite another account")
                    else:
                        check(raw == (source / rel).read_bytes(), rel + " is not identical to the archived file")
                checks.append(("Compare " + rel, one))
        else:
            source = session.snapshot / "players"
            dirs, files = session.manifest["dirs"], sorted(session.manifest["files"])

            def tree():
                check(listing(players) == (dirs, files), "the generated folder's file list differs from your settings")

            checks.append(("Generated folder has the same files as your current folder", tree))
            for rel in files:
                def one(rel=rel):
                    raw = (players / rel).read_bytes()
                    if rel in stores:
                        check(raw == staged()[stores[rel]], rel + " differs from staged.zip")
                    else:
                        check(raw == (source / rel).read_bytes(), rel + " is not identical to your current file")
                checks.append(("Compare " + rel, one))

    def records():
        if restoring:
            source = archive
            archived = read_stores(source, session.account)
            check(staged() == archived, "staged stores differ from the archived backup")
            return
        check_draft_records(session, request, staged())

    checks.append(("Archived stores were copied exactly" if restoring else "Only the requested records changed",
                   records))
    return checks


def run_checks(checks, tick):
    results = []
    for label, step in checks:
        try:
            step()
            results.append(dict(label=label, ok=True, detail=""))
        except ERRORS as e:
            results.append(dict(label=label, ok=False, detail=message(e)))
        tick(label)
    return results


# Jobs

class Job:
    def __init__(self, kind, label):
        self.id = secrets.token_hex(12)
        self.kind, self.label = kind, label
        self.status, self.step, self.total = "running", 0, 0
        self.result = self.error = self.choices = None
        self.lock = threading.Lock()
        self.thread = None

    def plan(self, total):
        with self.lock:
            self.total = max(total, self.step)

    def say(self, label):
        with self.lock:
            self.label = label

    def tick(self, label=None):
        with self.lock:
            self.step += 1
            self.total = max(self.total, self.step)
            if label:
                self.label = label

    def choose(self, choices):
        with self.lock:
            self.status, self.label, self.choices = "choose", "Choose an account", choices

    def finish(self, result=None, error=None):
        with self.lock:
            if self.status != "running":
                return
            self.status = "error" if error else "done"
            self.result, self.error = result, error

    def view(self):
        with self.lock:
            return dict(id=self.id, kind=self.kind, status=self.status, step=self.step, total=self.total,
                        label=self.label, result=self.result, error=self.error, choices=self.choices)


class App:
    """Shared state behind the HTTP routes. ZIP mode holds a ready session from the start."""

    def __init__(self, data_root=None, players=None, session=None, account=None):
        self.data_root = Path(data_root) if data_root else None
        self.players = Path(players) if players else None
        self.preferred = account
        self.pinned = None
        self.mode = "zip" if session else "live"
        self.session = session
        self.jobs, self.choices = {}, {}
        self.lock, self.pin_lock = threading.Lock(), threading.Lock()
        self.current = None
        self.opener = open_path
        self.stop = None
        if session:
            job = self.current = Job("startup", "Ready")
            job.step = job.total = 1
            job.finish(dict(players=None, account=None, account_label=None, snapshot=None))
            self.jobs[job.id] = job

    def _running(self, *kinds):
        return any(j.status == "running" and j.kind in kinds for j in self.jobs.values())

    def _launch(self, kind, label, work):
        job = Job(kind, label)

        def run():
            try:
                job.finish(work(job))
            except ERRORS as e:
                job.finish(error=message(e))
            except Exception as e:
                traceback.print_exc()
                job.finish(error="Unexpected error: " + message(e))

        self.jobs[job.id] = job
        job.thread = threading.Thread(target=run, daemon=True)
        job.thread.start()
        return job

    def _ready(self):
        with self.lock:
            if self.session is None:
                raise Busy("loading")
            return self.session

    def _trial(self, name):
        session = self._ready()
        check(isinstance(name, str) and TRIAL.fullmatch(name) is not None, "unknown trial")
        folder = session.root / name
        check(folder.is_dir() and not is_link(folder) and (folder / "plan.json").is_file(), "unknown trial")
        return session, folder

    def view(self, job_id):
        job = self.jobs.get(job_id)
        return job.view() if job else None

    def state(self):
        session = self._ready()
        saved = []
        for name, load in (("pins.json", load_pins), ("stars.json", load_stars)):
            path, owner = self._mark_store(session, name)
            try:
                saved.append(load(path).get(owner))
            except (OSError, ValueError):
                saved.append(None)
        return session.state(saved[0] or [], saved[1])

    def _mark_store(self, session, name):
        """The page's address changes at every launch, so browser storage cannot hold these lists."""
        return (self.data_root or session.root) / name, session.account or "offline"

    def _marking(self, ids, on):
        session = self._ready()
        check(is_ids(ids) and ids and isinstance(on, bool), "invalid request")
        check(not on or (len(ids) == 1 and ids[0] in session.model["controls"]), "unknown setting")
        return session

    def pin(self, ids, pinned):
        path, owner = self._mark_store(self._marking(ids, pinned), "pins.json")
        with self.pin_lock:
            saved = load_pins(path)
            mine = saved.get(owner, [])
            saved[owner] = mine + [i for i in ids if i not in mine] if pinned else [i for i in mine if i not in ids]
            write_json(path, saved)
        return dict(pins=saved[owner])

    def star(self, ids, starred):
        """Add to or remove from Quick Settings. The in-game favorites file is only ever read."""
        session = self._marking(ids, starred)
        path, owner = self._mark_store(session, "stars.json")
        with self.pin_lock:
            saved = load_stars(path)
            mine = {k: [i for i in v if i not in ids]
                    for k, v in saved.get(owner, dict(added=[], removed=[])).items()}
            if starred:
                mine["added"] += ids
            else:
                seeds = favorites.seeds(session.model)
                mine["removed"] += [i for i in dict.fromkeys(ids) if i in seeds]
            saved[owner] = mine
            write_json(path, saved)
        return dict(mine)

    def startup(self):
        with self.lock:
            current = self.current
            if self.mode == "zip" and current is not None:
                return current.id
            if current is not None and current.status in ("running", "choose"):
                return current.id
        try:
            return self.start()
        except Busy:
            return self.current.id

    def start(self, selection=None, choose=False):
        if self.mode == "zip":
            check(not choose, "Switching accounts is not available for a copied ZIP")
            return self.current.id
        with self.lock:
            if self._running("swap"):
                raise Busy("A swap is in progress")
            if self._running("startup"):
                raise Busy("Settings are already being retrieved")
            self.session = None
            self.current = self._launch("startup", "Retrieving current settings",
                                        lambda job: self._startup(job, selection, choose))
            return self.current.id

    def switch(self):
        return self.start(choose=True)

    def account(self, choice):
        with self.lock:
            check(self.mode == "live" and self.current is not None and self.current.status == "choose"
                  and isinstance(choice, str) and choice in self.choices, "unknown account choice")
            selection = self.choices[choice]
            self.pinned = (selection["root"], selection["account"])
        return self.start(selection)

    def _pick(self, entries):
        if self.pinned:
            for e in entries:
                if same_path(e["root"], self.pinned[0]) and e["account"] == self.pinned[1]:
                    return e
        if self.preferred:
            match = [e for e in entries if e["account"] == self.preferred]
            check(match, "Account folder %s was not found" % self.preferred)
            return match[0]
        return entries[0]

    def _startup(self, job, selection, choose):
        job.say("Finding your players folder")
        entries = ranked(self.players)
        if not entries:
            check(False, incomplete_profile_error(candidates()) or
                  ("No Call of Duty players folder with COD26 settings was found. "
                   "Start the game once, or run with --players PATH."))
        with self.lock:
            self.choices = {e["id"]: e for e in entries}
        if choose:
            job.choose([dict(id=e["id"], label=e["label"]) for e in entries])
            return None
        if selection is not None:
            selection = next((e for e in entries if e["id"] == selection["id"]), selection)
        else:
            selection = self._pick(entries)
        job.say("Checking that Call of Duty is closed")
        check(not game_running(), RUNNING)
        session = capture(job, self.data_root, Path(selection["root"]), selection["account"],
                          entries, selection["id"])
        with self.lock:
            if self.current is job:
                self.session = session
        return dict(players=str(session.live), account=session.account, account_label=session.label,
                    snapshot=str(session.snapshot))

    def build(self, request):
        session = self._ready()
        with self.lock:
            if self._running("swap"):
                raise Busy("A swap is in progress")
        return self._build_trial(session, request)

    def _build_trial(self, session, request):
        result = editor.build(session.data, session.donor, request, session.root)
        folder = session.root / result["trial"]
        staged = stage.read_snapshot(folder / "staged.zip")[1]
        players = None
        if session.live:
            players = folder / "players"
            emit_players(session, players, staged)
        text = folder / "CHANGES.txt"
        save_bytes(text, changes_text(session, folder.name, result["changes"], staged).encode("utf-8"))
        return dict(result, players=str(players) if players else None, changes_txt=str(text))

    def verify_draft(self, request):
        """Verify live edits in memory. Only Swap needs a players tree or change log."""
        session = self.live_session()
        # Freeze the request before handing it off to a worker.
        request = json.loads(stage.canonical(request))
        with self.lock:
            if self.session is not session or self._running("startup", "verify", "swap"):
                raise Busy("Wait for the current task to finish")
            check(not session.swapped, "Retrieve current settings before verifying another draft.")
            session.verified = None
            return self._launch("verify", "Checking your current settings",
                                lambda job: self._verify_draft(job, session, request)).id

    def _verify_draft(self, job, session, request):
        job.plan(len(stage.FILES) + 3)
        check_current(session)
        job.tick("Checking the requested edits")
        stores, report = editor.assemble(session.data, session.donor, request)
        check(set(stores) == set(stage.FILES) and report["reverse_verified"], "Incomplete draft.")
        job.tick("Reading back settings")
        for name in stage.FILES:
            raw = stores[name]
            check(0 < len(raw) <= stage.MAX and stage.fingerprint(raw) == report["output"][name],
                  "Invalid draft store: " + name)
            stage.parse_store(name, raw)
            job.tick("Checking " + name)
        check_draft_records(session, request, stores)
        job.tick("Settings verified")
        with self.lock:
            check(self.session is session, "The active account changed. Verify your settings again.")
            session.verified = (job.id, request, stores)
        return dict(ok=True, preview=job.id, changes=report["changes"], stores=len(stores))

    def verified_draft(self, session, preview):
        draft = session.verified
        check(session is self.session and not session.swapped and draft and draft[0] == preview,
              "This preview has expired. Generate config again.")
        return draft

    def verify(self, trial):
        session, folder = self._trial(trial)
        with self.lock:
            if self._running("startup", "swap"):
                raise Busy("Wait for the current task to finish")
            return self._launch("verify", "Verifying generated config",
                                lambda job: self._verify(job, session, folder)).id

    def _verify(self, job, session, folder):
        checks = verification(session, folder)
        job.plan(len(checks))
        results = run_checks(checks, job.tick)
        result = dict(ok=all(r["ok"] for r in results), checks=results)
        write_json(folder / "verify.json", dict(result, time=now().isoformat(timespec="seconds")))
        return result

    def open_active(self):
        session = self.live_session()
        check(session.swapped and session.live.is_dir(), "Swap a config before opening the active folder.")
        self.opener(session.live)
        return dict(ok=True)

    def open(self, trial):
        _, folder = self._trial(trial)
        target = folder / "players" if self.mode == "live" else folder
        check(target.is_dir(), "the generated folder is missing")
        self.opener(target)
        return dict(ok=True)

    def live_session(self):
        session = self._ready()
        check(session.live is not None and self.data_root is not None,
              "This needs live settings. Start the editor without a ZIP.")
        return session

    def archives(self):
        session = self.live_session()
        listed = []
        for entry in archive_entries(self.data_root):
            restore = restore_eligibility(session, self.data_root, entry["id"])
            listed.append(dict(entry, current=session.account in entry["accounts"], restore=restore))
        return listed

    def _archived(self, name):
        check(isinstance(name, str) and name in {e["id"] for e in archive_entries(self.data_root)},
              "That backup is no longer in the archive.")
        return self.data_root / "archive" / name / "players"

    def archived(self, name):
        return self.imported(name)[1]

    def imported(self, name):
        """Account and stores of an archived players folder."""
        session = self.live_session()
        players = self._archived(name)
        account = pick(accounts(players), session.account)
        return account, read_stores(players, account)

    def reveal(self, name):
        self.live_session()
        self.opener(self._archived(name))
        return dict(ok=True)

    def backup(self, name):
        """Copy the retrieved players folder into the archive under a name the player chose."""
        session = self.live_session()
        check(isinstance(name, str), "Name the backup with up to 60 letters, numbers, spaces or - _ ( ) . , ' & +")
        name = name.strip()
        if not name:
            name = "Backup"
        check(NAME.fullmatch(name) and not name.endswith("."),
              "Name the backup with up to 60 letters, numbers, spaces or - _ ( ) . , ' & +")
        with self.lock:
            if self._running("startup", "swap"):
                raise Busy("Wait for the current task to finish")
        dirs, files = session.manifest["dirs"], sorted(session.manifest["files"])
        moved = "Your settings changed since the app opened. Retrieve current settings, then back up."
        try:
            check(listing(session.live) == (dirs, files)
                  and same(inventory(session.live, files), session.manifest["files"]), moved)
        except OSError:
            raise ValueError(moved)
        archive = fresh_dir(self.data_root / "archive", "%s - account %s - %s"
                            % (now().strftime("%Y-%m-%d %H-%M-%S"), session.account, name))
        try:
            copy_tree(session.snapshot / "players", archive / "players", dirs, files)
            check(listing(archive / "players") == (dirs, files)
                  and same(inventory(archive / "players", files), session.manifest["files"]),
                  "The backup copy does not match your players folder.")
            write_provenance(archive, archive / "players", session.account, "named-backup", session.live)
        except BaseException:
            shutil.rmtree(archive, ignore_errors=True)
            raise
        return dict(id=archive.name, archive=str(archive))

    def restore_preview(self, name):
        session = self.live_session()
        self._archived(name)
        preview = restore_eligibility(session, self.data_root, name)
        preview["label"] = next(e["label"] for e in archive_entries(self.data_root) if e["id"] == name)
        return preview

    def restore_backup(self, name):
        """Stage a byte-for-byte restoration trial. Does not swap or write the live folder."""
        session = self.live_session()
        preview = self.restore_preview(name)
        check(preview["eligible"], preview["reasons"][0] if preview["reasons"] else IMPORT_FALLBACK)
        with self.lock:
            if self._running("startup", "swap"):
                raise Busy("A swap is in progress")
        check_current(session)
        players = self._archived(name)
        stores = parse_players(players, session.account)
        source = stage.inspect(session.data)["source"]
        output = {n: stage.fingerprint(stores[n]) for n in stage.FILES}
        changes = restore_changes(session.data, stores)
        report = dict(format=editor.VERSION, source=source, output=output, changes=changes,
                      reverse_verified=True, game_acceptance="untested",
                      steps=dict(restore=name, copied="archived players folder"))
        folder = Path(tempfile.mkdtemp(prefix="trial-", dir=session.root))
        try:
            plan = dict(format=editor.VERSION, source=source, request=dict(restore=name),
                        restore=dict(archive=name, account=session.account, players=str(players),
                                     output=output))
            save_bytes(folder / "plan.json", (stage.canonical(plan) + "\n").encode())
            stage.write_bundle(folder / "staged.zip", stores, report)
            editor.export(folder / "staged.zip", folder / "readback")
            save_bytes(folder / "readback" / editor.READING, editor.menu_text(editor.model(stores)).encode())
            dest = folder / "players"
            compose_restore(session.snapshot / "players", players, dest, session.account)
            archived_stores = parse_players(dest, session.account)
            check(archived_stores == stores, "The restoration copy does not match the archived backup.")
            for other in other_account_dirs(session.snapshot / "players", session.account):
                check(listing(dest / other) == listing(session.snapshot / "players" / other)
                      and integrity_of(dest / other) == integrity_of(session.snapshot / "players" / other),
                      "Restore backup must not overwrite another account folder.")
            _, current_files = listing(session.snapshot / "players")
            _, files = listing(dest)
            archived = {rel: (dest / rel).read_bytes() for rel in files}
            previous = {rel: (session.snapshot / "players" / rel).read_bytes() for rel in current_files}
            file_notes = []
            for rel in sorted(set(previous) | set(archived)):
                if rel not in previous:
                    file_notes.append((rel, "added"))
                elif rel not in archived:
                    file_notes.append((rel, "removed"))
                elif previous[rel] != archived[rel]:
                    file_notes.append((rel, "changed"))
            text = folder / "CHANGES.txt"
            save_bytes(text, restore_changes_text(session, folder.name, name, changes, file_notes).encode("utf-8"))
            session.restore_trials[folder.name] = (plan, self.data_root)
            for _, step in verification(session, folder):
                step()
        except BaseException:
            session.restore_trials.pop(folder.name, None)
            shutil.rmtree(folder, ignore_errors=True)
            raise
        return dict(trial=folder.name, changes=changes, stores=len(stores),
                    players=str(folder / "players"), changes_txt=str(folder / "CHANGES.txt"),
                    restore=True, archive=name, preview=preview)

    def swap_preview(self, preview):
        session = self.live_session()
        with self.lock:
            if self._running("startup", "verify", "swap"):
                raise Busy("Wait for the current task to finish")
            _, request, verified = self.verified_draft(session, preview)
            check(request != {"original": True}, "There are no changes to swap.")

            def install(job):
                check(not game_running(), RUNNING)
                check_current(session)
                job.say("Preparing the verified config")
                result = self._build_trial(session, request)
                return self._swap(job, session, session.root / result["trial"], verified=verified)

            return self._launch("swap", "Checking your current settings", install).id

    def swap(self, trial):
        check(self.mode == "live", "Swap is not available for a copied ZIP")
        session, folder = self._trial(trial)
        with self.lock:
            if self._running("startup", "verify", "swap"):
                raise Busy("Wait for the current task to finish")
            check(not session.swapped, "A config was already swapped in. Retrieve current settings first.")
            return self._launch("swap", "Swapping active player config",
                                lambda job: self._swap(job, session, folder)).id

    def _swap(self, job, session, folder, *, verified=None):
        live, generated = session.live, folder / "players"
        incoming = live.parent / INCOMING
        live_dirs, live_files = session.manifest["dirs"], sorted(session.manifest["files"])
        restoring = restore_request(stage.load_sheet(folder / "plan.json")["request"])
        dirs, files = listing(generated) if restoring else (live_dirs, live_files)
        checks = verification(session, folder)
        n = len(files)
        job.plan(len(checks) + 1 + len(live_files) + n + 1 + n + n + 1 + n + 1)
        job.say("Verifying generated config")
        failed = [r for r in run_checks(checks, job.tick) if not r["ok"]]
        if failed:
            raise ValueError("Verification failed (%s: %s). Nothing was changed."
                             % (failed[0]["label"], failed[0]["detail"]))
        job.say("Checking that Call of Duty is closed")
        check(not game_running(), RUNNING)
        job.tick()
        job.say("Checking your current settings")
        try:
            check(listing(live) == (live_dirs, live_files), MOVED)
            check(same(inventory(live, live_files, job.tick), session.manifest["files"]), MOVED)
        except OSError:
            raise ValueError(MOVED)
        job.say("Checking generated config")
        expected = inventory(generated, files, job.tick)
        remove(incoming)
        try:
            job.say("Copying generated config next to your players folder")
            copy_tree(generated, incoming, dirs, files, job.tick)
            check(listing(incoming) == (dirs, files) and same(inventory(incoming, files, job.tick), expected),
                  "the copied config does not match")
            if verified is not None:
                check(read_stores(incoming, session.account) == verified,
                      "The install candidate no longer matches the verified preview.")
            if restoring:
                source = trusted_restore(session, folder, stage.load_sheet(folder / "plan.json"))
                # Check the actual install candidate against the approved archive and saved other accounts.
                others = set(other_account_dirs(session.snapshot / "players", session.account))
                for rel in files:
                    origin = session.snapshot / "players" if rel.split("/", 1)[0] in others else source
                    check((incoming / rel).read_bytes() == (origin / rel).read_bytes(), "Restoration copy changed.")
                check(not game_running(), RUNNING)
        except BaseException as e:
            remove(incoming)
            raise ValueError("Swap failed: %s. Your settings were not changed." % message(e)) from e
        request = stage.load_sheet(folder / "plan.json")["request"]
        if restore_request(request):
            label = "before swap - restore backup (%s)" % folder.name
        else:
            count = sum(len(request.get(part, ())) for part in ("edits", "copies", "experimental", "choices",
                                                                "companions"))
            label = "before swap - %d changes (%s)" % (count, folder.name)
        archive = fresh_dir(self.data_root / "archive", "%s - account %s - %s"
                            % (now().strftime("%Y-%m-%d %H-%M-%S"), session.account, label))
        archived = archive / "players"
        moved = []
        try:
            job.say("Archiving your current settings")
            move_tree(live, archived, lambda: moved.append(True))
            job.tick()
            job.say("Installing generated config")
            os.replace(incoming, live)
            job.tick()
            job.say("Checking installed settings")
            check(listing(live) == (dirs, files), "installed file list differs")
            check(same(inventory(live, files, job.tick), expected), "installed settings do not match")
            shutil.copyfile(folder / "CHANGES.txt", archive / "CHANGES.txt")
            write_provenance(archive, archived, session.account, "before-swap", live)
            state = load_state(self.data_root)
            state["last_swap"] = dict(players=str(generated), account=session.account, live=str(live),
                                      archive=str(archive), trial=folder.name,
                                      time=now().isoformat(timespec="seconds"))
            write_json(self.data_root / "state.json", state)
            job.tick()
        except BaseException as e:
            note = restore(live, incoming, archived, archive, bool(moved), session.manifest)
            raise ValueError("Swap failed: %s. %s" % (message(e), note)) from e
        session.swapped = True
        return dict(archive=str(archive), changes_txt=str(archive / "CHANGES.txt"), players=str(live))

    def shutdown(self):
        with self.lock:
            if self._running("swap"):
                raise Busy("Wait for the swap to finish")
        return dict(ok=True)

    def settle(self):
        """Let a running swap finish or roll back before the process exits."""
        for job in list(self.jobs.values()):
            if job.kind == "swap" and job.thread is not None:
                job.thread.join()


def restore(live, incoming, archived, archive, moved, manifest):
    """Put the archived players folder back. Removes live only once the archive is complete."""
    try:
        remove(incoming)
        if not moved:
            if archived.exists():
                shutil.rmtree(archived)
            archive.rmdir()
            return "Your settings were not changed."
        dirs, files = listing(archived)
        check((dirs, files) == (manifest["dirs"], sorted(manifest["files"]))
              and same(inventory(archived, files), manifest["files"]), "the archive copy is incomplete")
        if os.path.lexists(live):
            shutil.rmtree(live)
        move_tree(archived, live)
        # A late failure may leave a change log or receipt. A nonempty
        # archive folder does not mean the restored players tree is missing.
        try:
            for rel in ("CHANGES.txt", PROVENANCE_FILE, PROVENANCE_FILE + ".tmp"):
                (archive / rel).unlink(missing_ok=True)
            receipt_path(archive.parent.parent, archive.name).unlink(missing_ok=True)
            archive.rmdir()
        except OSError:
            pass
        return "Your previous settings were restored to " + str(live) + "."
    except ERRORS as e:
        return ("Automatic restore did not finish (%s). Your previous settings are in %s. "
                "With the game closed, move that folder back to %s." % (message(e), archived, live))
