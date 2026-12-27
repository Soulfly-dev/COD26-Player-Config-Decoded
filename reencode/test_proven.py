"""Proven 2026-12-26 mappings. Synthetic stores and temp directories only."""
import struct
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
import zipfile

import menu_editor as editor
import presets
import stage
import standard
from menu_paths import PAGES
from test_stage import example, frame, item

MAIN, PM, LOCAL, SYSTEM = stage.PROFILES[0], stage.PROFILES[1], "g.cod26.1.0.l.txt", "s.1.0.cod26.txt"
WHEEL = MAIN + "/1/4AB2B98A@1/i32"
LIMIT = LOCAL + "/0/HTTPStreamLimitMBytes@0/word32"
VEHICLE = MAIN + "/1/1ECE0A6C@1/string"
VEHICLE_F32 = MAIN + "/1/1ECE0A6C@0/f32"
CHUTE = MAIN + "/1/F2F42EAD@0/string"
STICK = MAIN + "/1/802B84C4@1/string"
MANTLE = MAIN + "/1/8B30C52A@1/string"
MANTLE_KBM = MAIN + "/1/FF2CE2EF@1/string"
CROUCH = MAIN + "/1/22AD4813@1/string"
ANGLE = MAIN + "/1/4FC49A3D@0/string"
ANGLE_KBM = MAIN + "/1/75C4214A@0/string"
SPRINT_KBM = MAIN + "/1/FE942404@1/string"
SPRINT_PAD = MAIN + "/1/71618A92@1/string"
MELEE_KBM = MAIN + "/1/60F29094@2/string"
MELEE_PAD = MAIN + "/1/94A393E2@2/string"
TACTICAL_KBM = MAIN + "/1/52D965B9@1/string"
SPRINT_PAD_BOOL = MAIN + "/1/FDEB806F@1/bool"
SPRINT_PAD_STR = MAIN + "/1/FDEB806F@2/string"
VOICE = MAIN + "/1/5540EDDC@0/string"
WALL = MAIN + "/1/E02D92C1@0/string"
ROLL = MAIN + "/1/10CF77F5@0/string"
FILTER = MAIN + "/1/B6E9F674@0/i32"
MOUNT_MOVE = MAIN + "/1/28B0BF82@0/string"
MOUNT_VIEW = MAIN + "/1/3704E632@0/string"
DELAY_PAD = MAIN + "/1/1E790B0B@0/string"
DELAY_KBM = MAIN + "/1/70A09DA3@0/string"
LAYOUT = MAIN + "/1/3C6BFC3A@1/string"


def text_line(key, a, b, value):
    return ("%s;%d;%d = %s\r\n" % (key, a, b, value)).encode()


def proven(limit=b"1024"):
    """December 26 mapping tokens on a synthetic twelve-store set. No player files."""
    data = example()
    data[MAIN] = frame(
        item(0x4AB2B98A, 6, struct.pack("<i", 500), 7589, 58861),
        item(0x1ECE0A6C, 8, struct.pack("<f", 1.0), 14695, 21371, scope=0),
        item(0x1ECE0A6C, 9, b"narrow\0", 37173, 11445),
        item(0xF2F42EAD, 9, b"infill_only\0", 17928, 7764, scope=0),
        item(0x802B84C4, 9, b"instance\0", 47039, 7764),
        item(0x8B30C52A, 9, b"none\0", 24537, 11445),
        item(0xFF2CE2EF, 9, b"jump\0", 24537, 11445),
        item(0x22AD4813, 9, b"goto\0", 4429, 11445),
        item(0x4FC49A3D, 9, b"loose\0", 7350, 7764, scope=0),
        item(0x75C4214A, 9, b"extra_tight\0", 7350, 7764, scope=0),
        item(0xFE942404, 9, b"single_tap_run\0", 31582, 11445),
        item(0x71618A92, 9, b"double_tap\0", 31582, 11445),
        item(0x60F29094, 9, b"carousel\0", 23085, 9045, scope=2),
        item(0x94A393E2, 9, b"hold_melee\0", 23085, 9045, scope=2),
        item(0x5540EDDC, 9, b"squad\0", 56338, 7764, scope=0),
        item(0xE02D92C1, 9, b"off\0", 6059, 7764, scope=0),
        item(0x10CF77F5, 9, b"off\0", 54236, 7764, scope=0),
        item(0xB6E9F674, 6, struct.pack("<i", 1), 6165, 11445, scope=0),
        item(0x28B0BF82, 9, b"off\0", 10209, 20945, scope=0),
        item(0x3704E632, 9, b"off\0", 10209, 5221, scope=0),
        item(0x1E790B0B, 9, b"long\0", 21780, 11445, scope=0),
        item(0x70A09DA3, 9, b"short\0", 21780, 11445, scope=0),
        item(0x3C6BFC3A, 9, b"buttons_nomad_lefty_alt\0", 37804, 39783),
        item(0x52D965B9, 9, b"disabled\0", 53916, 7764),
        item(0x10BD1EB6, 9, b"always\0", 16431, 7764),
        item(0xA7138DEC, 9, b"ads_melee\0", 5663, 43096),
        item(0x9AF06424, 9, b"none\0", 18044, 7764),
        item(0xFDEB806F, 1, bytes([0]), 17649, 48403),
        item(0xFDEB806F, 9, b"off\0", 56896, 7764, scope=2),
        item(0xF01DD007, 1, bytes([0]), 17649, 48403),
        item(0xF01DD007, 9, b"off\0", 56896, 7764, scope=2),
        item(0x01DD01AD, 1, bytes([1]), 17649, 20945),
        item(0x9C5B4265, 1, bytes([0]), 17649, 48403),
        item(0xB531D428, 1, bytes([1]), 17649, 20945),
        item(0xF2056CD9, 1, bytes([0]), 57752, 48403, scope=0),
    ) + frame() + frame()
    data[PM] = frame(
        item(0xFE942404, 9, b"single_tap_sprint\0", 50564, 43096, scope=0),
        item(0x71618A92, 9, b"single_tap_sprint\0", 50564, 43096, scope=0),
    ) + frame() + frame()
    data[LOCAL] += (b"HTTPStreamLimitMBytes@0;29045;7764 = " + limit + b"\r\n"
                    b"HTTPStreamUsageLimit@0;57752;48403 = false\r\n")
    data[SYSTEM] += (b"ReflectionProbeRelighting@0;42543;9045 = 4 // 1 to 4\r\n" +
                     text_line("ReflectionProbeHalfResolution@0", 57752, 48403, "true"))
    return data


def pages_of(state):
    return {p["rid"]: p for p in [*state["pages"], *state["extras"]]}


def current(state, rid):
    page = pages_of(state)[rid]
    return [state["controls"][sid]["current"] for sid in page["ids"]]


def standard_rids(state):
    shown = [p for p in state["pages"] if p["rid"].startswith("S") and p.get("role") != "offmenu"]
    shown += [p for p in state["extras"] if p.get("standard") and p.get("role") != "offmenu"]
    return {p["rid"] for p in shown}


def snapshot_zip(folder, data):
    path = Path(folder) / "synthetic.zip"
    with zipfile.ZipFile(path, "x") as archive:
        for name, raw in data.items():
            archive.writestr(name, raw)
    return path


class Recorded(unittest.TestCase):
    def test_synthetic_snapshot_records_proven_tokens(self):
        src = proven()
        with TemporaryDirectory() as folder:
            loaded = stage.read_snapshot(snapshot_zip(folder, src))[1]
        self.assertEqual(loaded, src)
        state = editor.model(loaded)
        pages = pages_of(state)
        self.assertEqual(pages["S002"]["ids"], [WHEEL])
        self.assertEqual(state["controls"][WHEEL]["current"], "500")
        self.assertEqual(pages["S238"]["ids"], [LIMIT])
        self.assertEqual(state["controls"][LIMIT]["current"], "1024")
        self.assertEqual(state["controls"][VEHICLE]["current"], "narrow")
        self.assertEqual(pages["S254"]["ids"], [VEHICLE, VEHICLE_F32])
        self.assertEqual(current(state, "S263"), ["infill_only"])
        self.assertEqual(current(state, "S191"), ["instance"])
        self.assertEqual(current(state, "S165"), ["none"])
        self.assertEqual(current(state, "S055"), ["jump"])
        self.assertEqual(current(state, "S045"), ["goto"])
        self.assertEqual(current(state, "S151"), ["loose"])
        self.assertEqual(current(state, "S041"), ["extra_tight"])
        self.assertEqual(current(state, "S058")[0], "single_tap_run")
        self.assertEqual(current(state, "S166")[0], "double_tap")
        high = editor.model(proven(b"65536"))
        self.assertEqual(high["controls"][LIMIT]["current"], "65536")

    def test_proven_tokens_write_and_reverse_on_synthetic_stores(self):
        src = proven()
        edits = {
            STICK: "none",
            CHUTE: "off",
            CROUCH: "toggle",
            ANGLE: "extra_tight",
            ANGLE_KBM: "loose",
            SPRINT_KBM: "single_tap_sprint",
            SPRINT_PAD: "single_tap_sprint",
        }
        state = editor.model(src)
        for sid, value in edits.items():
            self.assertEqual(state["controls"][sid]["access"], "EDIT", sid)
            self.assertNotEqual(state["controls"][sid]["current"], value)
        with TemporaryDirectory() as folder:
            trial = editor.build(src, None, {"edits": edits, "copies": []}, folder)
            written = stage.read_snapshot(Path(folder) / trial["trial"] / "staged.zip")[1]
        after = editor.model(written)
        for sid, value in edits.items():
            self.assertEqual(after["controls"][sid]["current"], value)
        restore = {sid: state["controls"][sid]["current"] for sid in edits}
        back, _ = editor.assemble(written, None, {"edits": restore, "copies": []})
        self.assertEqual(back[MAIN], src[MAIN])
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {SPRINT_KBM: "double_tap"}, "copies": []})
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {SPRINT_PAD: "single_tap_run"}, "copies": []})
        sprint, _ = editor.assemble(src, None, {"edits": {}, "copies": [],
                                                "experimental": {SPRINT_PAD:"single_tap_run"}})
        self.assertEqual(editor.records(sprint)[SPRINT_PAD]["value"], "single_tap_run")
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {ANGLE: "medium"}, "copies": []})
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {ANGLE_KBM: "medium"}, "copies": []})
        self.assertEqual(state["controls"][VEHICLE]["access"], "EDIT")
        self.assertEqual(state["controls"][VEHICLE_F32]["access"], "READ ONLY")
        fov_before = editor.records(src)[VEHICLE_F32]["raw_le"]
        out, _ = editor.assemble(src, None, {"edits": {VEHICLE: "wide"}, "copies": []})
        self.assertEqual(editor.model(out)["controls"][VEHICLE]["current"], "wide")
        self.assertEqual(editor.records(out)[VEHICLE_F32]["raw_le"], fov_before)
        reset, _ = editor.assemble(src, None, {"edits": {VEHICLE: "default"}, "copies": []})
        self.assertEqual(editor.records(reset)[VEHICLE]["value"], "default")
        self.assertEqual(editor.records(reset)[VEHICLE_F32]["raw_le"], fov_before)

    def test_mouse_wheel_delay_writes_500_inside_0_to_500(self):
        src = proven()
        state = editor.model(src)
        control = state["controls"][WHEEL]
        self.assertEqual(control["current"], "500")
        rule = stage.RULES.get((MAIN, 1, "4AB2B98A@1", "i32"))
        self.assertIsNotNone(rule, "Mouse Wheel Delay write rule 0 to 500 has not landed")
        self.assertEqual(rule["domain"], "0 to 500")
        self.assertEqual(control["access"], "EDIT")
        with TemporaryDirectory() as folder:
            low = editor.build(src, None, {"edits": {WHEEL: "0"}, "copies": []}, folder)
            zeroed = stage.read_snapshot(Path(folder) / low["trial"] / "staged.zip")[1]
            self.assertEqual(editor.model(zeroed)["controls"][WHEEL]["current"], "0")
            high = editor.build(zeroed, None, {"edits": {WHEEL: "500"}, "copies": []}, folder)
            self.assertEqual(editor.model(stage.read_snapshot(
                Path(folder) / high["trial"] / "staged.zip")[1])["controls"][WHEEL]["current"], "500")
        for value in ("-1", "501"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                editor.assemble(src, None, {"edits": {WHEEL: value}, "copies": []})

    def test_download_limit_records_mb_and_writes_when_converted(self):
        src = proven()
        state = editor.model(src)
        self.assertEqual(state["controls"][LIMIT]["current"], "1024")
        self.assertEqual(editor.model(proven(b"65536"))["controls"][LIMIT]["current"], "65536")
        control = state["controls"][LIMIT]
        self.assertEqual(control["access"], "EDIT")
        self.assertEqual(control["kind"], "word32")
        self.assertEqual(control["domain"], "one of " + ", ".join(str(n*1024) for n in range(1,65)))
        with TemporaryDirectory() as folder:
            trial = editor.build(src, None, {"edits": {LIMIT: "65536"}, "copies": []}, folder)
            written = stage.read_snapshot(Path(folder) / trial["trial"] / "staged.zip")[1]
        self.assertIn(b"HTTPStreamLimitMBytes@0;29045;7764 = 65536", written[LOCAL])
        self.assertEqual(editor.model(written)["controls"][LIMIT]["current"], "65536")
        back, _ = editor.assemble(written, None, {"edits": {LIMIT: "1024"}, "copies": []})
        self.assertEqual(back[LOCAL], src[LOCAL])
        for value in ("2049", "0", "1024.0"):
            with self.subTest(value=value), self.assertRaises(ValueError):
                editor.assemble(src, None, {"edits": {LIMIT: value}, "copies": []})

    def test_complete_controller_grounded_mantle_can_record_none(self):
        src = proven()
        state = editor.model(src)
        self.assertEqual(state["controls"][MANTLE]["current"], "none")
        self.assertEqual(state["controls"][MANTLE_KBM]["current"], "jump")
        self.assertEqual(pages_of(state)["S055"].get("role"), "pending")
        self.assertEqual(state["controls"][MANTLE]["access"], "EDIT")
        out, _ = editor.assemble(src, None, {"edits": {MANTLE: "jump"}, "copies": []})
        self.assertEqual(editor.model(out)["controls"][MANTLE]["current"], "jump")
        back, _ = editor.assemble(out, None, {"edits": {MANTLE: "none"}, "copies": []})
        self.assertEqual(back[MAIN], src[MAIN])
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {MANTLE_KBM: "none"}, "copies": []})


class CombatInteraction(unittest.TestCase):
    def test_tactical_stance_behavior_keyboard_writes_disabled_and_respawn(self):
        src = proven()
        state = editor.model(src)
        self.assertEqual(state["controls"][TACTICAL_KBM]["access"], "EDIT")
        self.assertEqual(state["controls"][TACTICAL_KBM]["current"], "disabled")
        out, _ = editor.assemble(src, None, {"edits": {TACTICAL_KBM: "upon death"}, "copies": []})
        self.assertEqual(editor.model(out)["controls"][TACTICAL_KBM]["current"], "upon death")
        back, _ = editor.assemble(out, None, {"edits": {TACTICAL_KBM: "disabled"}, "copies": []})
        self.assertEqual(back[MAIN], src[MAIN])

    def test_sprint_cancel_reload_shows_bool_and_archived_string_sibling(self):
        src = proven()
        state = editor.model(src)
        pages = pages_of(state)
        for rid, sid_bool, sid_str in (("S189", SPRINT_PAD_BOOL, SPRINT_PAD_STR),
                                       ("O078", MAIN + "/1/F01DD007@1/bool", MAIN + "/1/F01DD007@2/string")):
            self.assertEqual(pages[rid].get("role"), "pending", rid)
            self.assertIn(sid_bool, pages[rid]["ids"])
            self.assertIn(sid_str, pages[rid]["ids"])
            self.assertEqual(state["controls"][sid_bool]["current"], "false")
            self.assertEqual(state["controls"][sid_str]["current"], "off")
            self.assertNotEqual(state["controls"][sid_bool]["access"], "EDIT")

    def test_workstream_five_rows_keep_documented_access(self):
        src = proven()
        state = editor.model(src)
        pages = pages_of(state)
        self.assertEqual(state["controls"][MAIN + "/1/10BD1EB6@1/string"]["access"], "EDIT")
        self.assertEqual(state["controls"][MAIN + "/1/A7138DEC@1/string"]["current"], "ads_melee")
        self.assertEqual(state["controls"][MAIN + "/1/9AF06424@1/string"]["access"], "EDIT")
        self.assertEqual(state["controls"][MAIN + "/1/802B84C4@1/string"]["access"], "EDIT")
        for rid in ("S082", "S129", "S198"):
            self.assertEqual(pages[rid].get("role"), "pending", rid)


class Guards(unittest.TestCase):
    def test_hold_melee_stays_protected_and_dedicated_melee_stays_read_only(self):
        self.assertFalse([r for r in stage.RULES.values() if "hold_melee" in r["domain"]])
        self.assertFalse([r for r in stage.DONOR_RULES.values() if "hold_melee" in r.get("domain", "")])
        self.assertFalse([r for r in stage.RESTORE_RULES.values() if "hold_melee" in r.get("domain", "")])
        src = proven()
        state = editor.model(src)
        pages = pages_of(state)
        for rid, sid, token in (("S076", MELEE_KBM, "carousel"), ("S178", MELEE_PAD, "hold_melee")):
            self.assertEqual(pages[rid]["role"], "pending")
            self.assertIn(sid, pages[rid]["ids"])
            self.assertEqual(state["controls"][sid]["current"], token)
            self.assertNotEqual(state["controls"][sid]["access"], "EDIT")
            with self.assertRaises(ValueError):
                editor.assemble(src, None, {"edits": {sid: "hold"}, "copies": []})
        self.assertIn("S076", standard.PENDING)
        self.assertIn("S178", standard.PENDING)

    def test_october_assist_and_profanity_rows_stay_off_the_standard_menu(self):
        state = editor.model(proven())
        shown = standard_rids(state)
        extras = {p["rid"]: p for p in state["extras"]}
        for rid, sid in (("O031", WALL), ("O032", ROLL), ("O264", FILTER)):
            self.assertNotIn(rid, shown)
            self.assertIn(rid, extras)
            self.assertIn(sid, extras[rid]["ids"])
            self.assertFalse(extras[rid].get("standard") and extras[rid].get("role") != "offmenu")

    def test_unproven_rows_stay_pending(self):
        state = editor.model(proven())
        pages = pages_of(state)
        for rid in ("S236", "S244", "S276", "S103", "S046", "S055"):
            self.assertEqual(pages[rid].get("role"), "pending", rid)
            self.assertIn(rid, standard.PENDING)
        self.assertNotIn("S041", standard.PENDING)
        self.assertNotEqual(pages["S041"].get("role"), "pending")
        self.assertEqual(pages["S236"]["ids"], [])
        self.assertEqual(pages["S236"]["evidence"], "none")
        self.assertEqual(pages["S244"]["evidence"], "candidate")
        self.assertEqual(set(pages["S244"]["ids"]),
                         {SYSTEM + "/0/ReflectionProbeRelighting@0/i32",
                          SYSTEM + "/0/ReflectionProbeHalfResolution@0/bool"})
        self.assertEqual(pages["S276"]["evidence"], "candidate")
        self.assertEqual(pages["S276"]["ids"], [VOICE])
        self.assertEqual(PAGES["S276"][1][0][2], "5540EDDC@0")
        self.assertFalse([link for link in PAGES["S276"][1] if "A85884AD" in link[2] or
                          "VoiceMuteStrategy" in link[2]])
        self.assertEqual(pages["S103"]["ids"], [])
        self.assertEqual(pages["S103"]["evidence"], "none")
        self.assertEqual(pages["S041"]["ids"], [ANGLE_KBM])
        self.assertEqual(state["controls"][ANGLE_KBM]["current"], "extra_tight")
        self.assertEqual(state["controls"][MANTLE_KBM]["current"], "jump")
        self.assertEqual(state["controls"][ANGLE_KBM]["access"], "EDIT")

    def test_mount_exit_links_split_records_not_legacy_delays(self):
        state = editor.model(proven())
        pages = pages_of(state)
        legacy = ("043A605E@1", "043A605E@2", "D73701F9@1", "D73701F9@2")
        for rid in ("S001", "S187"):
            self.assertEqual(pages[rid]["ids"], [MOUNT_MOVE, MOUNT_VIEW], rid)
            for sid in pages[rid]["ids"]:
                self.assertFalse(any(key in sid for key in legacy), sid)
        self.assertEqual(state["controls"][MOUNT_MOVE]["domain"], "one of off, instant, medium")
        self.assertEqual(state["controls"][MOUNT_VIEW]["domain"], "one of off, instant, medium")


class Restore(unittest.TestCase):
    def test_new_proven_rows_write_only_listed_tokens(self):
        src = proven()
        state = editor.model(src)
        pages = pages_of(state)
        self.assertEqual(pages["S001"]["ids"], [MOUNT_MOVE, MOUNT_VIEW])
        self.assertNotIn("S001", standard.PENDING)
        self.assertNotIn("S165", standard.PENDING)
        self.assertNotIn("S254", standard.PENDING)
        self.assertNotIn("S238", standard.PENDING)
        self.assertNotIn("S096", standard.PENDING)
        edits = {MOUNT_MOVE: "instant", MOUNT_VIEW: "medium", MANTLE: "jump",
                 VEHICLE: "wide", LAYOUT: "buttons_default", LIMIT: "65536"}
        for sid, value in edits.items():
            self.assertEqual(state["controls"][sid]["access"], "EDIT", sid)
            self.assertTrue(state["controls"][sid].get("portable"), sid)
        out, _ = editor.assemble(src, None, {"edits": edits, "copies": []})
        after = editor.model(out)
        self.assertEqual(editor.records(src)[VEHICLE_F32], editor.records(out)[VEHICLE_F32])
        for sid, value in edits.items():
            self.assertEqual(after["controls"][sid]["current"], value)
        move_only, _ = editor.assemble(src, None, {"edits": {MOUNT_MOVE: "instant"}, "copies": []})
        view_only, _ = editor.assemble(src, None, {"edits": {MOUNT_VIEW: "medium"}, "copies": []})
        self.assertEqual(editor.model(move_only)["controls"][MOUNT_MOVE]["current"], "instant")
        self.assertEqual(editor.model(move_only)["controls"][MOUNT_VIEW]["current"], "off")
        self.assertEqual(editor.model(view_only)["controls"][MOUNT_VIEW]["current"], "medium")
        self.assertEqual(editor.model(view_only)["controls"][MOUNT_MOVE]["current"], "off")
        for sid, value in ((MOUNT_MOVE, "slow"), (VEHICLE, "narrower"), (LAYOUT, "buttons_charlie"),
                           (LIMIT, "2049"), (DELAY_PAD, "short"), (DELAY_KBM, "long")):
            with self.subTest(sid=sid, value=value), self.assertRaises(ValueError):
                editor.assemble(src, None, {"edits": {sid: value}, "copies": []})

    def test_promoted_partial_lists_keep_exact_record_restore(self):
        live = proven()
        archived = proven()
        archived[MAIN] = live[MAIN].replace(
            item(0x1E790B0B, 9, b"long\0", 21780, 11445, scope=0),
            item(0x1E790B0B, 9, b"short\0", 21780, 11445, scope=0),
        ).replace(
            item(0x70A09DA3, 9, b"short\0", 21780, 11445, scope=0),
            item(0x70A09DA3, 9, b"medium\0", 21780, 11445, scope=0),
        )
        self.assertEqual(stage.RULES[(MAIN, 1, "1E790B0B@0", "string")]["domain"], "one of medium, long")
        self.assertIn((MAIN, 1, "1E790B0B@0", "string"), stage.RESTORE_RULES)
        self.assertNotIn((MAIN, 1, "1E790B0B@0", "string"), stage.DONOR_RULES)
        with self.assertRaises(ValueError):
            editor.assemble(live, None, {"edits": {DELAY_PAD: "short"}, "copies": []})
        donor = editor.model(archived)
        target = editor.model(live)
        self.assertEqual(target["controls"][DELAY_KBM]["access"], "EDIT")
        self.assertTrue(target["controls"][DELAY_KBM].get("portable"))
        values = presets.recorded(donor, editor.records(archived))
        preview = presets.preview(target, editor.records(live), values, private=True,
                                  theirs=editor.records(archived))
        self.assertIn(DELAY_PAD, preview.get("choices", {}))
        self.assertEqual(preview["values"][DELAY_PAD], "short")
        self.assertEqual(preview["values"][DELAY_KBM], "medium")
        self.assertNotIn(DELAY_KBM, preview.get("choices", {}))
        wheel = MAIN + "/1/4AB2B98A@1/i32"
        self.assertEqual(preview["values"][wheel], "500")
        self.assertNotIn(wheel, preview.get("choices", {}))
        out, _ = editor.assemble(live, None, {"edits": {DELAY_KBM: "medium"},
                                              "choices": {DELAY_PAD: preview["choices"][DELAY_PAD]},
                                              "copies": []})
        restored = editor.model(out)
        self.assertEqual(restored["controls"][DELAY_PAD]["current"], "short")
        self.assertEqual(restored["controls"][DELAY_KBM]["current"], "medium")
        with self.assertRaises(ValueError):
            editor.assemble(out, None, {"edits": {DELAY_PAD: "short"}, "copies": []})
        self.assertEqual(editor.model(live)["controls"][MELEE_PAD]["access"], "READ ONLY")
        self.assertNotIn((MAIN, 1, "94A393E2@2", "string"), stage.RULES)
        self.assertNotIn((MAIN, 1, "94A393E2@2", "string"), stage.RESTORE_RULES)
        self.assertNotIn((MAIN, 1, "60F29094@2", "string"), stage.DONOR_RULES)


if __name__ == "__main__":
    unittest.main()
