"""Workstreams 7–9: gyro/aiming, interface/chat, graphics/downloads (synthetic stores only)."""
import unittest

import menu_editor as editor
import stage
import standard
from test_proven import proven
from test_transfer import synthetic


def sid(key, kind="string"):
    return f"{stage.MAIN}/1/{key}/{kind}"


CAM = sid("37E2A820@1")
WPN = sid("C84F0EB4@0")
CURVE = sid("8F3AF2B0@1")
RAT = sid("0204AEAF@1")
GH = sid("886A7671@1", "f32")
GV = sid("EA196973@1", "f32")
STEADY_T = sid("E3ED959F@1", "f32")
STEADY_S = sid("B3E42582@1", "f32")
FLICK_ACT = sid("5E0CDFE7@1")
SUB_SIZE = sid("505AA796@0", "i32")
MENU_TEXT = sid("ECAD2BCF@0", "f32")
CHAT_SIZE = sid("8338F2E0@0", "i32")
PROMPTS = sid("93E6170D@0", "i32")
NAMEPLATE = sid("47568AFC@0")
TELEM = sid("974CFD02@0")
HUD = sid("0DADAC9F@0", "i32")
LIMIT = "g.cod26.1.0.l.txt/0/HTTPStreamLimitMBytes@0/word32"
ENABLE = "g.cod26.1.0.l.txt/0/HTTPStreamUsageLimit@0/bool"
VEHICLE = sid("1ECE0A6C@1")
VEHICLE_F32 = sid("1ECE0A6C@0", "f32")
WEAPON_FOV = sid("A3C1877A@0", "f32")
CHUTE = sid("F2F42EAD@0")
VOICE = sid("5540EDDC@0")
RELIGHT = "s.1.0.cod26.txt/0/ReflectionProbeRelighting@0/i32"
HALF = "s.1.0.cod26.txt/0/ReflectionProbeHalfResolution@0/bool"


class GyroAndAiming(unittest.TestCase):
    def test_camera_and_weapon_gyro_write_independently(self):
        src = synthetic()
        weapon_before = editor.records(src)[WPN]["value"]
        out, _ = editor.assemble(src, None, {"edits": {CAM: "ads_or_offhand"}, "copies": []})
        self.assertEqual(editor.records(out)[CAM]["value"], "ads_or_offhand")
        self.assertEqual(editor.records(out)[WPN]["value"], weapon_before)
        cam_before = editor.records(src)[CAM]["value"]
        out2, _ = editor.assemble(src, None, {"edits": {WPN: "always_on"}, "copies": []})
        self.assertEqual(editor.records(out2)[WPN]["value"], "always_on")
        self.assertEqual(editor.records(out2)[CAM]["value"], cam_before)

    def test_s130_linear_is_experimental_only(self):
        src = synthetic()
        self.assertEqual(editor.model(src)["controls"][CURVE]["access"], "EDIT")
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {CURVE: "linear"}, "copies": []})
        out, report = editor.assemble(src, None,
                                       {"edits": {}, "copies": [], "experimental": {CURVE: "linear"}})
        self.assertEqual(editor.records(out)[CURVE]["value"], "linear")
        self.assertIn(CURVE, {c["id"] for c in report["changes"]})

    def test_gyro_sliders_are_copy_only_with_trial_ranges(self):
        src = synthetic()
        for key in (GH, GV, STEADY_T, STEADY_S, sid("537C0362@1", "f32"), sid("6D34D3C6@1", "f32")):
            control = editor.model(src)["controls"][key]
            self.assertEqual(control["access"], "COPY ONLY", key)
            self.assertEqual(control["trial"]["basis"], "Estimated range", key)
        out, _ = editor.assemble(src, None, {"edits": {}, "copies": [], "experimental": {GH: "20"}})
        self.assertEqual(float(editor.records(out)[GH]["value"]), 20.0)
        with self.assertRaises(ValueError):
            editor.assemble(src, None, {"edits": {}, "copies": [], "experimental": {GH: "40.01"}})

    def test_gyro_ratcheting_and_flick_activation_copy_only_trials(self):
        src = synthetic()
        for key in (RAT, FLICK_ACT):
            control = editor.model(src)["controls"][key]
            self.assertEqual(control["access"], "COPY ONLY", key)
            self.assertIn("choices", control["trial"])
        self.assertIn("O007", standard.PENDING)
        self.assertIn("O025", standard.PENDING)


class InterfaceAndChat(unittest.TestCase):
    def test_subtitles_and_menu_text_standard_domains(self):
        src = synthetic()
        state = editor.model(src)["controls"]
        self.assertEqual(state[SUB_SIZE]["access"], "EDIT")
        self.assertEqual(state[SUB_SIZE]["domain"], "one of 0, 1")
        self.assertIn("2", state[SUB_SIZE]["trial"]["choices"])
        self.assertEqual(state[MENU_TEXT]["access"], "EDIT")
        out, _ = editor.assemble(src, None, {"edits": {SUB_SIZE: "1", MENU_TEXT: "1.4"}, "copies": []})
        self.assertEqual(editor.model(out)["controls"][SUB_SIZE]["current"], "1")
        self.assertEqual(editor.model(out)["controls"][MENU_TEXT]["current"], "1.4")

    def test_promoted_interface_rows(self):
        src = synthetic()
        state = editor.model(src)["controls"]
        self.assertEqual(state[HUD]["access"], "EDIT")
        self.assertEqual(state[HUD]["domain"], "0 to 1")
        self.assertEqual(state[NAMEPLATE]["access"], "EDIT")
        self.assertEqual(state[TELEM]["access"], "EDIT")
        for key in (CHAT_SIZE, PROMPTS):
            self.assertEqual(state[key]["access"], "COPY ONLY", key)
            self.assertIn("choices", state[key]["trial"])
        self.assertIn("S311", standard.PENDING)
        self.assertIn("S346", standard.PENDING)
        self.assertIn("S347", standard.PENDING)

    def test_game_chat_voice_stays_candidate_without_menu_link(self):
        src = proven()
        pages = {p["rid"]: p for p in [*editor.model(src)["pages"], *editor.model(src)["extras"]]}
        self.assertEqual(pages["S276"]["evidence"], "candidate")
        self.assertEqual(pages["S276"]["role"], "pending")
        self.assertEqual(pages["S276"]["ids"], [VOICE])
        self.assertEqual(editor.model(src)["controls"][VOICE]["access"], "READ ONLY")


class GraphicsAndDownloads(unittest.TestCase):
    def test_download_limit_and_enable_are_independent(self):
        src = proven()
        state = editor.model(src)["controls"]
        self.assertEqual(state[LIMIT]["access"], "EDIT")
        self.assertEqual(state[ENABLE]["access"], "EDIT")
        limit_before = editor.records(src)[LIMIT]["raw_le"]
        out, _ = editor.assemble(src, None, {"edits": {ENABLE: "true"}, "copies": []})
        self.assertEqual(editor.records(out)[LIMIT]["raw_le"], limit_before)
        self.assertNotIn("S238", standard.PENDING)
        pages = {p["rid"]: p for p in editor.model(src)["pages"]}
        self.assertIn("S236", standard.PENDING)
        self.assertEqual(pages["S236"]["ids"], [])

    def test_vehicle_fov_string_and_float_stay_separate(self):
        src = proven()
        f32_before = editor.records(src)[VEHICLE_F32]["raw_le"]
        out, _ = editor.assemble(src, None, {"edits": {VEHICLE: "wide"}, "copies": []})
        self.assertEqual(editor.model(out)["controls"][VEHICLE]["current"], "wide")
        self.assertEqual(editor.records(out)[VEHICLE_F32]["raw_le"], f32_before)
        self.assertNotIn("S254", standard.PENDING)

    def test_weapon_fov_and_parachute_pending_or_trial(self):
        src = synthetic()
        self.assertEqual(editor.model(src)["controls"][WEAPON_FOV]["access"], "READ ONLY")
        self.assertIn("choices", editor.model(src)["controls"][WEAPON_FOV]["trial"])
        self.assertEqual(editor.model(proven())["controls"][CHUTE]["access"], "EDIT")
        self.assertIn("S252", standard.PENDING)

    def test_graphics_native_pairs_stay_candidate_with_import_slots(self):
        src = proven()
        pages = {p["rid"]: p for p in editor.model(src)["pages"]}
        self.assertEqual(pages["S244"]["evidence"], "candidate")
        self.assertEqual(set(pages["S244"]["ids"]), {RELIGHT, HALF})
        self.assertIn("S244", standard.PENDING)
        self.assertIn("S249", standard.PENDING)


if __name__ == "__main__":
    unittest.main()