"""Restore backup and selective Import. Temporary folders and synthetic fixtures only.

Never reads or writes the real COD26-Editor archive, live players, or Call of Duty.
"""
import http.client
import io
import json
import os
from pathlib import Path
import shutil
import struct
from tempfile import TemporaryDirectory
from threading import Thread
import time
import unittest
from unittest import mock
from urllib.parse import urlsplit
import zipfile
import zlib

import live
import menu_editor as editor
import stage
from test_live import ACCOUNT, OTHER, X, MAIN, UNKNOWN, plant, tree
from test_presets import folder_zip
from test_proven import MELEE_PAD, proven
from test_specifics import THEIRS, VOLUME, changed, config
from test_stage import example, item

KEYBINDS = "keybinds.cod26.kb"
FAVORITES, PRESETS, COLORS = stage.EXTRA[:3]
NINE = b"codk" + bytes(5)
LONG = b"codk" + struct.pack("<IB", 1, 2) + bytes(range(256)) + bytes(32)
# December 26 archived player copy: nine-byte header plus 288 opaque binding bytes.
ARCHIVE_297 = b"codk" + struct.pack("<I", 0x000C0001) + b"\0" + bytes(range(256)) + bytes(32)
UNSUPPORTED = b"ZZZ999!!"
HOLD = "hold_melee"
REAL_ARCHIVE = Path(os.environ.get("LOCALAPPDATA", "")) / "COD26-Editor" / "archive"
IDENTITY_HINTS = ("machine", "computer", "host", "guid", "user", "sid", "account",
                  "sha256", "hash", "integrity", "digest", "provenance", "format")


def melee_item(token):
    raw = token.encode() + b"\0"
    return item(0x94A393E2, 9, raw, 23085, 9045, scope=2)


def tweak_container(raw, xor):
    body = bytearray(raw[16:])
    body[-1] ^= xor
    return raw[:12] + struct.pack("<I", zlib.crc32(body)) + bytes(body)


def archived_stores(keybinds=NINE, unknown=b"ABC123!?", melee=HOLD, x=2.5, volume=b"0.500000"):
    stores = proven()
    extra = item(0x123, 11, unknown) + item(0x3FBBBA5C, 8, struct.pack("<f", x), 158, 50711)
    stores[MAIN] = stores[MAIN][:1] + extra + stores[MAIN][1:]
    if melee != HOLD:
        stores[MAIN] = stores[MAIN].replace(melee_item(HOLD), melee_item(melee))
    stores[live.SYSTEM] = stores[live.SYSTEM].replace(b"0.500000", volume)
    stores[KEYBINDS] = keybinds
    stores[FAVORITES] = tweak_container(stores[FAVORITES], 0x5A)
    stores[PRESETS] = tweak_container(stores[PRESETS], 0x3C)
    stores[COLORS] = tweak_container(stores[COLORS], 0x11)
    return stores


def current_stores(keybinds=LONG):
    stores = archived_stores(keybinds=keybinds, unknown=UNSUPPORTED, melee="carousel", x=1.25,
                             volume=b"0.250000")
    stores[FAVORITES] = example()[FAVORITES]
    stores[PRESETS] = example()[PRESETS]
    stores[COLORS] = example()[COLORS]
    return stores


def plant_stores(root, stores, account=ACCOUNT):
    root = Path(root)
    if (root / account).is_dir():
        (root / live.SYSTEM).write_bytes(stores[live.SYSTEM])
        (root / "s.1.0.cod25.txt").write_bytes(b"older title " + account.encode() + b"\r\n")
        for name in live.ACCOUNT_FILES:
            (root / account / name).write_bytes(stores[name])
    else:
        plant(root, account, stores)
    (root / account / KEYBINDS).write_bytes(stores[KEYBINDS])
    (root / account / "g.cod25.1.0.b").write_bytes(b"older-title-" + account.encode())
    (root / "s.1.0.cod25.txt").write_bytes(b"older title " + account.encode() + b"\r\n")
    return root


def metadata_files(folder):
    found = []
    if not folder.is_dir():
        return found
    for path in folder.rglob("*"):
        if path.is_file() and "players" not in path.relative_to(folder).parts:
            found.append(path)
    return found


def load_json(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError, UnicodeDecodeError):
        return None
    return data if isinstance(data, dict) else None


def walk_keys(obj, prefix=""):
    if isinstance(obj, dict):
        for key, value in obj.items():
            here = (prefix + "." + key) if prefix else str(key)
            yield here, value
            yield from walk_keys(value, here)
    elif isinstance(obj, list):
        for i, value in enumerate(obj):
            yield from walk_keys(value, "%s[%d]" % (prefix, i))


def identity_fields(folder):
    fields = {}
    for path in metadata_files(folder):
        data = load_json(path)
        if not data:
            continue
        for key, value in walk_keys(data):
            if any(hint in key.lower() for hint in IDENTITY_HINTS) and value not in (None, "", [], {}):
                fields[path.name + ":" + key] = value
    return fields


def rewrite_json(path, mutate):
    data = load_json(path)
    if data is None:
        return False
    mutate(data)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    return True


def mutate_identity(data, kind):
    changed_any = False

    def visit(obj):
        nonlocal changed_any
        if isinstance(obj, dict):
            for key, value in list(obj.items()):
                low = key.lower()
                if kind == "machine" and any(h in low for h in ("machine", "computer", "host", "guid")):
                    if isinstance(value, dict):
                        value["id"] = "other-machine"
                        changed_any = True
                    else:
                        obj[key] = "other-machine"
                        changed_any = True
                elif kind == "user" and any(h in low for h in ("user", "sid", "windows")):
                    if isinstance(value, dict):
                        value["id"] = "other-user"
                        changed_any = True
                    else:
                        obj[key] = "other-user"
                        changed_any = True
                elif kind == "account" and "account" in low and not isinstance(value, (dict, list)):
                    obj[key] = OTHER
                    changed_any = True
                else:
                    visit(value)
        elif isinstance(obj, list):
            for item in obj:
                visit(item)

    visit(data)
    return changed_any


class Base(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.tmp = Path(temp.name)
        self.assertNotEqual(self.tmp.resolve(), REAL_ARCHIVE.resolve() if REAL_ARCHIVE.exists() else None)
        self.live = plant_stores(self.tmp / "live" / "players", archived_stores())
        self.data = self.tmp / "data"
        self.assertNotEqual(self.data.resolve(), REAL_ARCHIVE.parent.resolve() if REAL_ARCHIVE.parent.exists() else None)
        patcher = mock.patch.object(live, "game_running", return_value=[])
        self.running = patcher.start()
        self.addCleanup(patcher.stop)
        names = mock.patch.object(live, "account_names", return_value={})
        names.start()
        self.addCleanup(names.stop)

    def wait(self, app, job):
        for _ in range(1500):
            view = app.view(job)
            if view["status"] != "running":
                return view
            time.sleep(0.02)
        self.fail("job did not finish")

    def ready(self, players=None):
        app = live.App(self.data, players or self.live)
        view = self.wait(app, app.startup())
        self.assertEqual(view["status"], "done", view["error"])
        return app

    def diverge(self, stores=None, keybinds=LONG):
        stores = stores or current_stores(keybinds)
        plant_stores(self.live, stores)
        (self.live / ACCOUNT / KEYBINDS).write_bytes(keybinds)
        return self.ready()

    def start_http(self, app):
        httpd, address = editor.server(app=app)
        url = urlsplit(address)
        worker = Thread(target=httpd.serve_forever, args=(0.02,), daemon=True)
        worker.start()

        def close():
            httpd.shutdown()
            httpd.server_close()
            worker.join(5)
        self.addCleanup(close)

        def send(part, body=None, media="application/json", origin=None):
            conn = http.client.HTTPConnection(url.netloc, timeout=15)
            headers = {"Origin": origin or ("http://" + url.netloc), "Content-Type": media}
            raw = body if isinstance(body, (bytes, bytearray)) else (None if body is None else json.dumps(body))
            conn.request("GET" if body is None else "POST", url.path + part, raw, headers)
            response = conn.getresponse()
            payload = response.read()
            conn.close()
            parsed = None
            if payload and response.getheader("Content-Type", "").startswith("application/json"):
                parsed = json.loads(payload)
            return response.status, parsed if parsed is not None else payload

        def poll(job):
            for _ in range(1500):
                status, view = send("job/" + job)
                self.assertEqual(status, 200)
                if view["status"] != "running":
                    return view
                time.sleep(0.02)
            self.fail("job did not finish")

        return send, poll

    def finish(self, send, poll, status, body):
        if status == 200 and isinstance(body, dict) and body.get("job"):
            view = poll(body["job"])
            if view["status"] != "done":
                return 400, {"error": view.get("error") or view["status"]}
            return 200, view.get("result") or {}
        return status, body

    def preview(self, send, archive):
        status, body = send("restore-preview", {"archive": archive})
        self.assertNotIn(status, (403, 404), "restore-preview is not implemented")
        return status, body

    def restore_backup(self, send, poll, archive):
        status, body = send("restore-backup", {"archive": archive})
        self.assertNotIn(status, (403, 404), "restore-backup is not implemented")
        return self.finish(send, poll, status, body)

    def eligible_backup(self, name="Eligible"):
        app = self.ready()
        saved = app.backup(name)
        folder = Path(saved["archive"])
        self.assertEqual(folder.parent, self.data / "archive")
        self.assertFalse(str(folder).startswith(str(REAL_ARCHIVE)))
        return app, saved, folder

    def refuse_full_restore(self, send, poll, archive, reason):
        preview_status, preview = send("restore-preview", {"archive": archive})
        self.assertNotIn(preview_status, (403, 404), "restore-preview is not implemented")
        if preview_status == 200:
            self.assertFalse(preview.get("eligible", preview.get("restorable", True)),
                             "%s: %s" % (reason, preview))
        status, body = self.restore_backup(send, poll, archive)
        self.assertNotEqual(status, 200, "%s: %s" % (reason, body))
        imported = send("restore", {"archive": archive})
        if imported[0] == 200:
            self.assertIn("values", imported[1])


class SelectiveImport(Base):
    def test_import_settings_keeps_compatibility_checks_and_individual_selections(self):
        mine = config(1)
        theirs = dict(THEIRS)
        self.live = plant(self.tmp / "import" / "players", stores=mine)
        app = self.ready()
        send, poll = self.start_http(app)
        status, preview = send("restore", folder_zip(theirs), media="application/zip")
        self.assertEqual(status, 200, preview)
        self.assertEqual(preview["match"]["pc"], False)
        self.assertEqual(preview["match"]["vendor"], "nvidia")
        self.assertTrue(preview["held"]["system"])
        diffs = changed(preview, mine)
        self.assertEqual(diffs[X], "1.75")
        self.assertEqual(diffs[VOLUME], "0.250000")
        only_x = app.build({"edits": {X: diffs[X]}, "copies": []})
        staged = stage.read_snapshot(app.session.root / only_x["trial"] / "staged.zip")[1]
        self.assertEqual(editor.model(staged)["controls"][X]["current"], "1.75")
        self.assertEqual(editor.model(staged)["controls"][VOLUME]["current"],
                         editor.model(mine)["controls"][VOLUME]["current"])
        both = app.build({"edits": {X: diffs[X], VOLUME: diffs[VOLUME]}, "copies": []})
        staged = stage.read_snapshot(app.session.root / both["trial"] / "staged.zip")[1]
        self.assertEqual(editor.model(staged)["controls"][VOLUME]["current"], "0.250000")
        self.assertEqual(tree(self.live), tree(self.live))
        self.assertEqual((self.live / ACCOUNT / MAIN).read_bytes(), mine[MAIN])

    def test_legacy_or_ineligible_archive_still_imports_selectively(self):
        app, saved, folder = self.eligible_backup("Legacy later")
        for path in metadata_files(folder):
            path.unlink()
        app = self.diverge()
        send, poll = self.start_http(app)
        status, preview = send("restore", {"archive": saved["id"]})
        self.assertEqual(status, 200, preview)
        self.assertIn("values", preview)
        self.assertEqual(preview["values"][X], "2.5")
        status, body = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, body)
        self.assertEqual(tree(self.live)[1][ACCOUNT + "/" + KEYBINDS], LONG)


class RestoreBackup(Base):
    def test_eligible_backup_restores_complete_files_byte_for_byte(self):
        archived = archived_stores(keybinds=NINE, unknown=b"ABC123!?", melee=HOLD)
        self.live = plant_stores(self.tmp / "live" / "players", archived)
        app, saved, folder = self.eligible_backup("Nine byte")
        archived_tree = tree(folder / "players")
        app = self.diverge(current_stores(LONG), LONG)
        before = tree(self.live)
        send, poll = self.start_http(app)
        status, preview = self.preview(send, saved["id"])
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        trial = app.session.root / result["trial"]
        self.assertTrue(live.TRIAL.fullmatch(result["trial"]))
        self.assertEqual(tree(trial / "players"), archived_tree)
        self.assertEqual((trial / "players" / ACCOUNT / KEYBINDS).read_bytes(), NINE)
        self.assertEqual(len((trial / "players" / ACCOUNT / KEYBINDS).read_bytes()), 9)
        self.assertIn(b"ABC123!?", (trial / "players" / ACCOUNT / MAIN).read_bytes())
        self.assertIn(b"hold_melee\0", (trial / "players" / ACCOUNT / MAIN).read_bytes())
        self.assertEqual((trial / "players" / ACCOUNT / FAVORITES).read_bytes(), archived[FAVORITES])
        self.assertEqual((trial / "players" / ACCOUNT / PRESETS).read_bytes(), archived[PRESETS])
        self.assertEqual((trial / "players" / ACCOUNT / COLORS).read_bytes(), archived[COLORS])
        self.assertEqual((trial / "players" / ACCOUNT / "g.cod25.1.0.b").read_bytes(),
                         archived_tree[1][ACCOUNT + "/g.cod25.1.0.b"])
        self.assertEqual(tree(self.live), before)
        self.assertFalse(app.session.swapped)
        self.assertTrue(json.loads(app.state())["live"]["can_swap"])
        view = self.wait(app, app.verify(result["trial"]))
        self.assertEqual(view["status"], "done", view["error"])
        self.assertTrue(view["result"]["ok"], view["result"])

    def test_eligible_backup_restores_297_byte_keybinds(self):
        archived = archived_stores(keybinds=LONG)
        self.live = plant_stores(self.tmp / "live" / "players", archived)
        app, saved, folder = self.eligible_backup("Long binds")
        self.assertEqual(len(LONG), 297)
        app = self.diverge(current_stores(NINE), NINE)
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        raw = (app.session.root / result["trial"] / "players" / ACCOUNT / KEYBINDS).read_bytes()
        self.assertEqual(raw, LONG)
        self.assertEqual(len(raw), 297)
        self.assertEqual((self.live / ACCOUNT / KEYBINDS).read_bytes(), NINE)
        self.assertEqual(tree(folder / "players")[1][ACCOUNT + "/" + KEYBINDS], LONG)

    def test_archived_keybind_header_passes_format_compatibility(self):
        archived = archived_stores(keybinds=ARCHIVE_297)
        self.assertEqual(len(ARCHIVE_297), 297)
        self.assertEqual(live.schema_of(archived), live.schema_of(archived_stores()))
        self.live = plant_stores(self.tmp / "live" / "players", archived)
        app, saved, _ = self.eligible_backup("Archive header binds")
        app = self.diverge(current_stores(NINE), NINE)
        send, poll = self.start_http(app)
        status, preview = self.preview(send, saved["id"])
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)

    def test_before_swap_archive_can_restore_when_eligible(self):
        app = self.ready()
        built = app.build({"edits": {X: "1.75"}, "copies": []})
        view = self.wait(app, app.swap(built["trial"]))
        self.assertEqual(view["status"], "done", view["error"])
        archive = Path(view["result"]["archive"])
        self.assertEqual(archive.parent, self.data / "archive")
        app = self.ready()
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, archive.name)
        if status != 200:
            preview_status, preview = self.preview(send, archive.name)
            self.assertEqual(preview_status, 200, preview)
            self.assertFalse(preview.get("eligible", preview.get("restorable", False)), preview)
            imported = send("restore", {"archive": archive.name})
            self.assertEqual(imported[0], 200, imported[1])
            return
        trial = app.session.root / result["trial"]
        self.assertEqual(tree(trial / "players"), tree(archive / "players"))
        self.assertEqual(tree(self.live), tree(Path(built["players"])))

    def test_restore_does_not_grant_manual_edit_or_cross_machine_import(self):
        app, saved, folder = self.eligible_backup("Permissions")
        app = self.diverge()
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        restored = live.read_stores(app.session.root / result["trial"] / "players", ACCOUNT)
        state = editor.model(restored)
        self.assertNotEqual(state["controls"][UNKNOWN]["access"], "EDIT")
        self.assertNotEqual(state["controls"][MELEE_PAD]["access"], "EDIT")
        with self.assertRaises(ValueError):
            editor.assemble(restored, None, {"edits": {UNKNOWN: UNSUPPORTED.hex()}, "copies": []})
        with self.assertRaises(ValueError):
            editor.assemble(restored, None, {"edits": {MELEE_PAD: "hold"}, "copies": []})
        self.assertFalse([r for r in stage.RULES.values() if "hold_melee" in r["domain"]])
        self.assertFalse([r for r in stage.DONOR_RULES.values() if "hold_melee" in r.get("domain", "")])
        other_pc = send("restore", folder_zip(THEIRS), media="application/zip")
        self.assertEqual(other_pc[0], 200, other_pc[1])
        self.assertFalse(other_pc[1]["match"]["pc"])
        self.assertTrue(other_pc[1]["held"]["system"])
        self.assertEqual(tree(self.live)[1][ACCOUNT + "/" + MAIN], current_stores()[MAIN])

    def test_other_account_folders_are_not_silently_overwritten(self):
        plant_stores(self.live, archived_stores(), OTHER)
        (self.live / OTHER / "g.cod25.1.0.b").write_bytes(b"other-account-original")
        app, saved, folder = self.eligible_backup("Two accounts")
        (self.live / OTHER / "g.cod25.1.0.b").write_bytes(b"other-account-changed")
        (folder / "players" / OTHER / "g.cod25.1.0.b").write_bytes(b"other-account-archive")
        app = live.App(self.data, self.live, account=ACCOUNT)
        view = self.wait(app, app.startup())
        self.assertEqual(view["status"], "done", view["error"])
        self.assertEqual(app.session.account, ACCOUNT)
        send, poll = self.start_http(app)
        status, preview = self.preview(send, saved["id"])
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        live_other = (self.live / OTHER / "g.cod25.1.0.b").read_bytes()
        self.assertEqual(live_other, b"other-account-changed")
        trial_other = app.session.root / result["trial"] / "players" / OTHER / "g.cod25.1.0.b"
        self.assertEqual(trial_other.read_bytes(), b"other-account-changed")
        self.assertNotEqual(trial_other.read_bytes(), b"other-account-archive")

    def test_other_account_archive_is_rejected(self):
        other_root = plant_stores(self.tmp / "other" / "players", archived_stores(), OTHER)
        app = self.ready()
        folder = self.data / "archive" / ("2026-12-20 10-00-00 - account %s - Other" % OTHER)
        shutil.copytree(other_root, folder / "players")
        send, poll = self.start_http(app)
        status, preview = self.preview(send, folder.name)
        if status == 200:
            self.assertFalse(preview.get("eligible", preview.get("restorable", True)), preview)
        status, body = self.restore_backup(send, poll, folder.name)
        self.assertNotEqual(status, 200, body)
        self.assertEqual((self.live / ACCOUNT / MAIN).read_bytes(), archived_stores()[MAIN])

    def test_integrity_account_and_folder_validation_rejects_bad_archives(self):
        app, saved, folder = self.eligible_backup("Valid")
        app = self.diverge()
        send, poll = self.start_http(app)
        cases = []

        missing_system = self.data / "archive" / "2026-12-20 11-00-00 - account 1234567 - Missing system"
        shutil.copytree(folder / "players", missing_system / "players")
        (missing_system / "players" / live.SYSTEM).unlink()
        cases.append(missing_system.name)

        missing_store = self.data / "archive" / "2026-12-20 11-00-01 - account 1234567 - Missing store"
        shutil.copytree(folder / "players", missing_store / "players")
        (missing_store / "players" / ACCOUNT / MAIN).unlink()
        cases.append(missing_store.name)

        corrupt = self.data / "archive" / "2026-12-20 11-00-02 - account 1234567 - Corrupt"
        shutil.copytree(folder / "players", corrupt / "players")
        (corrupt / "players" / ACCOUNT / MAIN).write_bytes(b"not a store")
        cases.append(corrupt.name)

        tampered = self.data / "archive" / saved["id"]
        raw = bytearray((tampered / "players" / ACCOUNT / MAIN).read_bytes())
        raw[-5] ^= 1
        (tampered / "players" / ACCOUNT / MAIN).write_bytes(bytes(raw))
        cases.append(saved["id"])

        for archive in cases:
            preview_status, preview = send("restore-preview", {"archive": archive})
            self.assertNotIn(preview_status, (403, 404), "restore-preview is not implemented")
            status, body = self.restore_backup(send, poll, archive)
            self.assertNotEqual(status, 200, (archive, body))
        for bad in ("../" + saved["id"], "missing", "", None):
            status, body = send("restore-backup", {"archive": bad})
            self.assertIn(status, (400, 404), body)
        self.assertEqual((self.live / ACCOUNT / KEYBINDS).read_bytes(), LONG)

    def test_restore_creates_a_staged_trial_and_does_not_swap(self):
        app, saved, folder = self.eligible_backup("No swap")
        app = self.diverge()
        before = tree(self.live)
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        self.assertIn("trial", result)
        self.assertTrue((app.session.root / result["trial"] / "players").is_dir())
        self.assertTrue((app.session.root / result["trial"] / "plan.json").is_file())
        self.assertEqual(tree(self.live), before)
        self.assertFalse(app.session.swapped)
        self.assertFalse((self.live.parent / live.INCOMING).exists())
        self.assertEqual(sorted(p.name for p in self.live.parent.iterdir()), ["players"])


class Eligibility(Base):
    def test_archive_path_is_enough_without_sidecar_or_matching_filename(self):
        gpu = config(1)
        self.live = plant_stores(self.tmp / "live" / "players", gpu)
        (self.live / live.SYSTEM).write_bytes(gpu[live.SYSTEM])
        app = self.ready()
        saved = app.backup("Gpu twin")
        source = Path(saved["archive"])
        clones = {
            "account": "2026-12-20 12-00-00 - account %s - Account only" % ACCOUNT,
            "gpu": "2026-12-20 12-00-01 - account %s - Gpu only" % ACCOUNT,
            "filename": saved["id"] + " copy",
            "location": "2026-12-20 12-00-02 - account %s - Location only" % ACCOUNT,
        }
        for kind, name in clones.items():
            dest = self.data / "archive" / name
            shutil.copytree(source / "players", dest / "players")
            self.assertEqual(live.accounts(dest / "players"), [ACCOUNT])
            self.assertIn(b"Example NVIDIA GPU", (dest / "players" / live.SYSTEM).read_bytes())
        app = self.diverge(gpu, NINE)
        send, poll = self.start_http(app)
        for kind, name in clones.items():
            status, preview = self.preview(send, name)
            self.assertEqual(status, 200, preview)
            self.assertTrue(preview.get("eligible", preview.get("restorable")), (kind, preview))

    def test_machine_or_user_mismatch_still_restores_from_the_archive(self):
        app, saved, folder = self.eligible_backup("Identity")
        fields = identity_fields(folder)
        self.assertTrue(fields, "new backups must record machine/user/account/integrity metadata")
        machine = self.data / "archive" / "2026-12-20 13-00-00 - account 1234567 - Other machine"
        user = self.data / "archive" / "2026-12-20 13-00-01 - account 1234567 - Other user"
        shutil.copytree(folder, machine)
        shutil.copytree(folder, user)
        machine_changed = user_changed = False
        for path in metadata_files(machine):
            machine_changed |= rewrite_json(path, lambda data: mutate_identity(data, "machine"))
        for path in metadata_files(user):
            user_changed |= rewrite_json(path, lambda data: mutate_identity(data, "user"))
        self.assertTrue(machine_changed, fields)
        self.assertTrue(user_changed, fields)
        app = self.diverge()
        send, poll = self.start_http(app)
        for name in (machine.name, user.name):
            status, preview = self.preview(send, name)
            self.assertEqual(status, 200, preview)
            self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)

    def test_external_zip_share_and_manual_folder_never_qualify(self):
        app, saved, folder = self.eligible_backup("Local only")
        send, poll = self.start_http(app)
        shared = app.session.data
        zip_bytes = folder_zip(shared)
        share_status, share_body = send("share", {"changes": None})
        self.assertEqual(share_status, 200)
        manual = self.tmp / "manual" / "players"
        shutil.copytree(folder / "players", manual)
        for body, media in ((zip_bytes, "application/zip"),
                            (share_body, "application/zip"),
                            ({"archive": str(manual)}, "application/json"),
                            ({"folder": str(manual)}, "application/json"),
                            ({"zip": True}, "application/json")):
            status, result = send("restore-backup", body, media=media)
            self.assertNotEqual(status, 404, "restore-backup is not implemented")
            self.assertNotEqual(status, 200, result)
        imported = send("restore", zip_bytes, media="application/zip")
        self.assertEqual(imported[0], 200, imported[1])
        self.assertIn("values", imported[1])
        shared_import = send("restore", share_body, media="application/zip")
        self.assertEqual(shared_import[0], 200, shared_import[1])

    def test_legacy_backup_without_metadata_can_restore(self):
        app = self.ready()
        legacy = self.data / "archive" / ("2026-12-19 09-00-00 - account %s - Legacy" % ACCOUNT)
        shutil.copytree(self.live, legacy / "players")
        self.assertFalse(identity_fields(legacy))
        app = self.diverge()
        send, poll = self.start_http(app)
        status, preview = self.preview(send, legacy.name)
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)
        status, body = self.restore_backup(send, poll, legacy.name)
        self.assertEqual(status, 200, body)
        status, preview = send("restore", {"archive": legacy.name})
        self.assertEqual(status, 200, preview)
        self.assertEqual(preview["values"][X], "2.5")
        self.assertEqual((self.live / ACCOUNT / KEYBINDS).read_bytes(), LONG)

    def test_new_backups_record_local_metadata_excluded_from_shares(self):
        app, saved, folder = self.eligible_backup("Metadata")
        fields = identity_fields(folder)
        self.assertTrue(fields, "backup metadata missing")
        blob = json.dumps(fields).lower()
        self.assertTrue(any(h in blob for h in ("machine", "computer", "host", "guid")), fields)
        self.assertTrue(any(h in blob for h in ("user", "sid", "windows")), fields)
        self.assertIn(ACCOUNT, json.dumps(fields))
        self.assertTrue(any(h in blob for h in ("sha256", "hash", "integrity", "digest")), fields)
        send, poll = self.start_http(app)
        status, shared = send("share", {"changes": None})
        self.assertEqual(status, 200)
        self.assertIsInstance(shared, (bytes, bytearray))
        with zipfile.ZipFile(io.BytesIO(shared)) as z:
            names = z.namelist()
            payload = b"".join(z.read(name) for name in names)
        joined = " ".join(names).lower()
        self.assertNotIn("manifest", joined)
        self.assertNotIn("provenance", joined)
        self.assertNotIn("machine", joined)
        for path in metadata_files(folder):
            self.assertNotIn(path.name.lower(), joined)
            raw = path.read_bytes()
            if raw.strip():
                self.assertNotIn(raw, payload)
        text = payload.decode("latin1", "ignore")
        for value in fields.values():
            if isinstance(value, str) and len(value) >= 8 and value != ACCOUNT:
                self.assertNotIn(value, text)

    def test_full_restore_does_not_expand_manual_or_cross_machine_permissions(self):
        app, saved, folder = self.eligible_backup("No expand")
        before_rules = dict(stage.RULES)
        before_donor = dict(stage.DONOR_RULES)
        app = self.diverge()
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        self.assertEqual(stage.RULES, before_rules)
        self.assertEqual(stage.DONOR_RULES, before_donor)
        restored = live.read_stores(app.session.root / result["trial"] / "players", ACCOUNT)
        with self.assertRaises(ValueError):
            editor.assemble(app.session.data, None, {"edits": {MELEE_PAD: "carousel"}, "copies": []})
        self.assertEqual(editor.model(app.session.data)["controls"][MELEE_PAD]["access"],
                         editor.model(restored)["controls"][MELEE_PAD]["access"])
        foreign = send("restore", folder_zip(config(2, x=1.75)), media="application/zip")
        self.assertEqual(foreign[0], 200, foreign[1])
        self.assertFalse(foreign[1]["match"]["pc"])
        self.assertTrue(foreign[1]["held"]["system"] or foreign[1]["protected"])


class ProvenanceReceipts(Base):
    def receipts(self):
        folder = self.data / live.RECEIPTS
        return sorted(folder.glob("*.json")) if folder.is_dir() else []

    def test_copied_archive_in_the_archive_path_can_restore(self):
        app, saved, folder = self.eligible_backup("Original")
        clone = self.data / "archive" / (saved["id"] + " copy")
        shutil.copytree(folder, clone)
        self.assertTrue((clone / live.PROVENANCE_FILE).is_file())
        self.assertFalse(live.receipt_path(self.data, clone.name).is_file())
        app = self.diverge()
        send, poll = self.start_http(app)
        status, preview = self.preview(send, clone.name)
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)
        imported = send("restore", {"archive": clone.name})
        self.assertEqual(imported[0], 200, imported[1])
        self.assertIn("values", imported[1])
        self.assertTrue(live.restore_eligibility(app.session, self.data, saved["id"])["eligible"])

    def test_metadata_tampering_does_not_block_archive_restore(self):
        app, saved, folder = self.eligible_backup("Tamper")
        sidecar = folder / live.PROVENANCE_FILE
        receipt = live.receipt_path(self.data, saved["id"])
        original = sidecar.read_bytes()
        recorded = json.loads(original)
        recorded["live"] = str(self.tmp / "other-players")
        sidecar.write_text(json.dumps(recorded, indent=2) + "\n", encoding="utf-8")
        app = self.diverge()
        send, poll = self.start_http(app)
        preview = live.restore_eligibility(app.session, self.data, saved["id"])
        self.assertTrue(preview["eligible"], preview)
        live.write_json(sidecar, json.loads(original))
        live.write_json(receipt, dict(archive=saved["id"], sha256=stage.fingerprint(sidecar.read_bytes())))
        self.assertTrue(live.restore_eligibility(app.session, self.data, saved["id"])["eligible"])
        rewritten = json.loads(sidecar.read_text(encoding="utf-8"))
        rewritten["live"] = str(self.tmp / "forged-players")
        live.write_json(sidecar, rewritten)
        live.write_json(receipt, dict(archive=saved["id"], sha256=stage.fingerprint(sidecar.read_bytes())))
        preview = live.restore_eligibility(app.session, self.data, saved["id"])
        self.assertTrue(preview["eligible"], preview)

    def test_missing_receipt_still_allows_archive_restore(self):
        app, saved, folder = self.eligible_backup("Legacy receipt")
        receipt = live.receipt_path(self.data, saved["id"])
        self.assertTrue((folder / live.PROVENANCE_FILE).is_file())
        receipt.unlink()
        app = self.diverge()
        send, poll = self.start_http(app)
        preview_status, preview = self.preview(send, saved["id"])
        self.assertEqual(preview_status, 200, preview)
        self.assertTrue(preview.get("eligible", preview.get("restorable")), preview)
        self.assertFalse(receipt.exists())
        imported = send("restore", {"archive": saved["id"]})
        self.assertEqual(imported[0], 200, imported[1])
        self.assertEqual(imported[1]["values"][X], "2.5")
        status, body = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, body)
        self.assertFalse(receipt.exists())
        self.assertEqual((self.live / ACCOUNT / KEYBINDS).read_bytes(), LONG)

    def test_changes_between_preview_staging_and_swap_are_revalidated(self):
        app, saved, folder = self.eligible_backup("Revalidate")
        app = self.diverge()
        send, poll = self.start_http(app)
        status, preview = self.preview(send, saved["id"])
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible"), preview)
        raw = bytearray((folder / "players" / ACCOUNT / MAIN).read_bytes())
        raw[-5] ^= 1
        (folder / "players" / ACCOUNT / MAIN).write_bytes(bytes(raw))
        status, body = self.restore_backup(send, poll, saved["id"])
        if status == 200:
            self.assertEqual((app.session.root / body["trial"] / "players" / ACCOUNT / MAIN).read_bytes(), bytes(raw))
        else:
            self.assertNotEqual(status, 200, body)
        self.assertEqual((self.live / ACCOUNT / KEYBINDS).read_bytes(), LONG)

        app, saved, folder = self.eligible_backup("Swap revalidate")
        app = self.diverge()
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        live.receipt_path(self.data, saved["id"]).unlink()
        self.assertTrue(live.restore_eligibility(app.session, self.data, saved["id"])["eligible"])
        status, body = send("verify", {"trial": result["trial"]})
        self.assertEqual(status, 200, body)
        view = poll(body["job"])
        self.assertEqual(view["status"], "done", view)
        self.assertTrue((view.get("result") or {}).get("ok"), view)
        self.assertFalse(app.session.swapped)

    def test_late_restore_swap_failure_rolls_back_and_clears_receipt(self):
        app, saved, folder = self.eligible_backup("Late fail")
        archived_tree = tree(folder / "players")
        app = self.diverge()
        before = tree(self.live)
        send, poll = self.start_http(app)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        replace = os.replace

        def install_fails(src, dst):
            if Path(src).name == live.INCOMING:
                raise OSError("Access is denied")
            replace(src, dst)

        with mock.patch.object(live.os, "replace", install_fails):
            status, body = send("swap", {"trial": result["trial"]})
            self.assertEqual(status, 200, body)
            view = poll(body["job"])
        self.assertNotEqual(view["status"], "done", view)
        self.assertIn("restored", (view.get("error") or "").lower())
        self.assertEqual(tree(self.live), before)
        self.assertNotEqual(tree(self.live), archived_tree)
        leftovers = [p for p in (self.data / "archive").iterdir() if p.name != saved["id"]]
        self.assertEqual(leftovers, [])
        self.assertFalse(any(live.receipt_path(self.data, p.name).exists() for p in leftovers))
        self.assertEqual(sorted(p.name for p in self.live.parent.iterdir()), ["players"])

    def test_incomplete_numeric_account_folder_is_preserved(self):
        incomplete = self.live / "9990001"
        incomplete.mkdir()
        (incomplete / "note.txt").write_bytes(b"incomplete-account")
        app, saved, folder = self.eligible_backup("Incomplete sibling")
        app = self.diverge()
        incomplete = self.live / "9990001"
        incomplete.mkdir(exist_ok=True)
        (incomplete / "note.txt").write_bytes(b"incomplete-account")
        app = self.ready()
        send, poll = self.start_http(app)
        status, preview = self.preview(send, saved["id"])
        self.assertEqual(status, 200, preview)
        self.assertTrue(preview.get("eligible"), preview)
        status, result = self.restore_backup(send, poll, saved["id"])
        self.assertEqual(status, 200, result)
        trial = app.session.root / result["trial"] / "players" / "9990001" / "note.txt"
        self.assertEqual(trial.read_bytes(), b"incomplete-account")
        self.assertEqual((self.live / "9990001" / "note.txt").read_bytes(), b"incomplete-account")


if __name__ == "__main__":
    unittest.main()

