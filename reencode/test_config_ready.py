"""Config ready in live mode. Synthetic players trees and a private loopback server only."""
import os
from pathlib import Path
import struct
import unittest
from unittest import mock

import live
import menu_editor as editor
import presets
from test_live import ACCOUNT, MAIN, REQUEST, X, members, tree
from test_restore_backup import Base
from test_stage import item

Y = MAIN + "/1/FD578836@1/f32"


class ConfigReady(Base):
    def setUp(self):
        super().setUp()
        path = self.live / ACCOUNT / MAIN
        data = path.read_bytes()
        vertical = item(0xFD578836, 8, struct.pack("<f", 3.96), 158, 50711)
        path.write_bytes(data[:1] + vertical + data[1:])
        self.request = {"edits": {Y: "2.96"}, "copies": []}
        self.app = self.ready()
        self.opened = []
        self.app.opener = self.opened.append
        self.send, self.poll = self.start_http(self.app)
        self.original = tree(self.live)
        self.initial = tree(self.data)

    def verify(self, request=None):
        status, body = self.send("verify", {"changes": request or self.request})
        self.assertEqual(status, 200, body)
        view = self.poll(body["job"])
        self.assertEqual(view["status"], "done", view)
        self.assertEqual(view["step"], view["total"])
        self.assertTrue(view["result"]["ok"])
        self.assertEqual(view["id"], view["result"]["preview"])
        return view["result"]

    def swap(self, preview):
        status, body = self.send("swap", {"preview": preview})
        self.assertEqual(status, 200, body)
        return self.poll(body["job"])

    def test_in_memory_verify_and_share_then_swap_only_the_verified_values(self):
        with mock.patch.object(editor, "build", side_effect=AssertionError("premature trial")):
            ready = self.verify()
            self.assertEqual(ready["stores"], 12)
            self.assertNotIn("trial", ready)
            [change] = ready["changes"]
            self.assertEqual(change["id"], Y)
            self.assertAlmostEqual(float(change["before"]), 3.96, places=5)
            self.assertAlmostEqual(float(change["stored"]), 2.96, places=5)
            ref = {"preview": ready["preview"]}
            status, summary = self.send("share-preview", ref)
            self.assertEqual(status, 200, summary)
            status, raw = self.send("share", ref)
            self.assertEqual(status, 200)
            self.assertEqual(set(members(raw)), {presets.SHARE_FILE})
            values = presets.read_share(raw)
            self.assertEqual(len(values), summary["total"])
            slot = self.app.session.model["controls"][Y]["portable"]["slot"]
            self.assertAlmostEqual(float(values[slot]), 2.96, places=5)
            self.assertEqual(self.send("open", {"active": True})[0], 400)
            self.assertEqual(self.opened, [])
            self.assertEqual(tree(self.live), self.original)
            self.assertEqual(tree(self.data), self.initial)
            self.assertFalse(self.app.archives())

        view = self.swap(ready["preview"])
        self.assertEqual(view["status"], "done", view)
        [entry] = self.app.archives()
        archive = Path(view["result"]["archive"])
        self.assertEqual(archive.name, entry["id"])
        self.assertEqual(tree(archive / "players"), self.original)
        self.assertIn("VerticalStickSensitivity", (archive / "CHANGES.txt").read_text(encoding="utf-8"))
        expected, _ = editor.assemble(self.app.session.data, None, self.request)
        self.assertEqual(live.read_stores(self.live, ACCOUNT), expected)
        self.assertEqual(self.send("open", {"active": True}), (200, {"ok": True}))
        self.assertEqual(self.opened, [self.live])
        self.assertEqual(self.send("swap", ref)[0], 400)
        self.assertEqual(self.send("share", ref)[0], 400)

    def test_replaced_failed_or_reloaded_previews_cannot_be_used(self):
        old = self.verify()["preview"]
        new = self.verify(REQUEST)["preview"]
        self.assertEqual(self.send("swap", {"preview": old})[0], 400)
        self.assertEqual(self.send("share", {"preview": old})[0], 400)
        self.assertEqual(self.send("share", {"preview": new, "changes": REQUEST})[0], 400)
        self.assertEqual(self.send("swap", {"preview": new, "trial": "trial-1"})[0], 400)
        status, body = self.send("verify", {"changes": {"edits": {X: "99"}, "copies": []}})
        self.assertEqual(status, 200)
        self.assertEqual(self.poll(body["job"])["status"], "error")
        self.assertEqual(self.send("share-preview", {"preview": new})[0], 400)
        self.assertEqual(self.send("swap", {"preview": body["job"]})[0], 400)
        self.assertEqual(tree(self.data), self.initial)
        other = self.verify()["preview"]
        self.assertEqual(self.wait(self.app, self.app.start())["status"], "done")
        self.assertEqual(self.send("swap", {"preview": other})[0], 400)
        self.assertEqual(tree(self.live), self.original)
        self.assertFalse(self.app.archives())

    def test_no_edits_can_share_but_not_swap(self):
        ref = {"preview": self.verify({"original": True})["preview"]}
        self.assertEqual(self.send("share", ref)[0], 200)
        self.assertEqual(self.send("swap", ref)[0], 400)
        self.assertEqual(tree(self.data), self.initial)

    def test_stale_live_files_and_running_game_are_refused_before_build(self):
        preview = self.verify()["preview"]
        self.running.return_value = ["cod.exe"]
        self.assertEqual(self.swap(preview)["error"], live.RUNNING)
        self.running.return_value = []
        (self.live / "new-file.txt").write_text("changed")
        self.assertEqual(self.swap(preview)["error"], live.MOVED)
        self.assertEqual(tree(self.data), self.initial)
        self.assertEqual((self.live / "new-file.txt").read_text(), "changed")

    def test_consistent_but_different_rebuild_cannot_replace_preview(self):
        preview = self.verify()["preview"]
        build = self.app._build_trial
        with mock.patch.object(self.app, "_build_trial", side_effect=lambda session, request: build(session, REQUEST)):
            view = self.swap(preview)
        self.assertEqual(view["status"], "error")
        self.assertIn("verified preview", view["error"])
        self.assertEqual(tree(self.live), self.original)
        self.assertFalse(self.app.archives())
        self.assertFalse((self.live.parent / live.INCOMING).exists())

    def test_failed_install_rolls_back_and_can_retry(self):
        preview = self.verify()["preview"]
        replace = os.replace

        def fail_install(src, dest):
            if Path(src).name == live.INCOMING:
                raise OSError("simulated install failure")
            replace(src, dest)

        with mock.patch.object(live.os, "replace", fail_install):
            self.assertEqual(self.swap(preview)["status"], "error")
        self.assertEqual(tree(self.live), self.original)
        self.assertFalse(self.app.archives())
        self.assertEqual(self.send("open", {"active": True})[0], 400)
        self.assertEqual(self.swap(preview)["status"], "done")
        self.assertEqual(len(self.app.archives()), 1)


if __name__ == "__main__":
    unittest.main()
