"""End-to-end checks using invented records in temporary folders."""
import struct
import unittest

import experimental
import live
import menu_editor as editor
import presets
import recover
import menu_text
import stage
from test_restore_backup import Base, KEYBINDS, LONG, plant_stores, tree
from test_stage import example, frame, item
from test_transfer import synthetic


def sid(key, kind="string"):
    return f"{stage.MAIN}/1/{key}/{kind}"


def request(edits, **kwargs):
    return dict(edits=edits, copies=[], **kwargs)


KBM, PAD = sid("68573C1D@1", "i32"), sid("123E1F55@1", "i32")
DOUBLE_PAD = sid("13A2530E@1", "i32")
TACTICAL_KBM = sid("52D965B9@1")
CURVE = sid("8F3AF2B0@1")
MELEE = sid("94A393E2@2")
LIMIT = "g.cod26.1.0.l.txt/0/HTTPStreamLimitMBytes@0/word32"


class Captures(unittest.TestCase):
    def test_paired_delays_are_all_or_nothing(self):
        data = synthetic()
        out, audit = editor.assemble(data, None, request({KBM:"100", PAD:"1000"}))
        changes = {a["id"]:a["stored"] for a in audit["changes"]}
        self.assertEqual(changes, {KBM:"100", PAD:"1000", sid("68573C1D@2"):"short",
                                   sid("123E1F55@2"):"longest"})
        self.assertEqual(editor.assemble(out, None, request({KBM:"250", PAD:"250"}))[0], data)
        for key, val in [(KBM,"0"), (PAD,"0"), (KBM,"1000"), (PAD,"100"),
                         (sid("68573C1D@2"), "short")]:
            for plan in [request({key:val}), request({}, experimental={key:val})]:
                with self.subTest(key=key, value=val), self.assertRaises(ValueError):
                    editor.assemble(data, None, plan)

    def test_controller_double_tap_short_reverses_without_sidecar(self):
        data = synthetic()
        picks = {DOUBLE_PAD: "200"}
        source, _ = editor.assemble(data, None, request(picks))
        _, out, _ = recover.plan(data, source, list(picks))
        self.assertEqual(out, source)
        self.assertEqual(recover.plan(source, data, list(picks))[1], data)

    def test_selective_import_counts_ping_sidecars(self):
        data = synthetic()
        picks = {KBM: "100", PAD: "1000", TACTICAL_KBM: "upon death"}
        source, audit = editor.assemble(data, None, request(picks))
        rows, incoming = editor.records(data), editor.records(source)
        omissions = presets.omissions(rows, incoming, {"values": picks}, source, data)
        self.assertEqual(omissions, [])
        self.assertEqual(len(audit["changes"]), len(picks) + 2)

    def test_forward_and_reverse_recovery(self):
        data = synthetic()
        picks = {KBM:"100", PAD:"1000", LIMIT:"32768", sid("ECAD2BCF@0","f32"):"1.4"}
        source, _ = editor.assemble(data, None, request(picks))
        _, out, report = recover.plan(data, source, list(picks))
        self.assertEqual(out, source)
        self.assertEqual(len(report["changes"]), 6)
        self.assertEqual(recover.plan(source, data, list(picks))[1], data)
        rows, incoming = editor.records(data), editor.records(source)
        self.assertEqual(presets.omissions(rows,incoming,{"values":picks},source,data), [])

    def test_unknown_or_missing_delay_token_disables_edit(self):
        data = example()
        primary = item(0x123E1F55, 6, struct.pack("<i", 250), 2139, 58861)
        for second in [b"",item(0x123E1F55, 9, b"short\0",18516,43096,2),
                       item(0x123E1F55, 9, b"default\0",18516,43097,2),
                       item(0x123E1F55, 9, b"default\0",18516,43096,0)]:
            data[stage.MAIN] = frame(primary,second) + frame()
            self.assertEqual(editor.model(data)["controls"][PAD]["access"], "READ ONLY")
            with self.assertRaises(ValueError):
                editor.assemble(data, None, request({PAD:"1000"}))

    def test_normal_and_opt_in_choices_keep_separate_domains(self):
        data = synthetic()
        controls = editor.model(data)["controls"]
        self.assertEqual(sum(c["access"]=="EDIT" or bool(c.get("trial")) for c in controls.values()), 852)
        self.assertEqual(sum(bool(c.get("trial",{}).get("supplement")) for c in controls.values()), 24)
        for key,val in [(CURVE,"dynamic"),(CURVE,"made_up"),(MELEE,"press_melee"),
                        (sid("FF2CE2EF@1"),"hold_melee"),(sid("ECAD2BCF@0","f32"),"1.41"),
                        (sid("886A7671@1","f32"),"40.01"), (sid("DDB1C55F@1","word32"),"16777216")]:
            with self.subTest(key=key, val=val), self.assertRaises(ValueError):
                editor.assemble(data, None, request({}, experimental={key:val}))
        trial = {CURVE:"linear",sid("ECAD2BCF@0","f32"):"1.2",sid("FF2CE2EF@1"):"none"}
        out, report = editor.assemble(data,None,request({LIMIT:"32768"}, experimental=trial))
        self.assertEqual(len(report["changes"]),4)
        self.assertEqual(editor.records(out)[LIMIT]["value"],"32768")
        values = presets.read_share(live.shared_zip(out))
        preview = presets.preview_share(editor.model(data), editor.records(data), values)
        for key, value in trial.items():
            self.assertIn(key, preview["experimental"])
            self.assertEqual(preview["values"][key], value)
        self.assertEqual(editor.records(data)[MELEE]["raw_le"], editor.records(out)[MELEE]["raw_le"])

    def test_every_trial_signature_and_its_choices(self):
        data = synthetic()
        rows = editor.records(data)
        reference = menu_text.render(editor.model(data))
        self.assertEqual(reference.count("//   Experimental only · "), len(experimental.CATALOG))
        seen = 0
        for row in rows.values():
            spec = experimental.match(row)
            if not spec:
                continue
            seen += 1
            self.assertIsNone(experimental.match(dict(row, A=row["A"] + 1)))
            self.assertIsNone(experimental.match(dict(row, tag="0xFF")))
            for raw in spec.get("choices", []):
                if raw != stage.display(row):
                    self.assertTrue(experimental.encode(row, raw, spec))
            if spec.get("basis") == "Candidate choices":
                with self.assertRaises(ValueError):
                    experimental.encode(row, "outside the list", spec)
        self.assertEqual(seen, len(experimental.CATALOG))


class Staged(Base):
    def test_mixed_live_mode_verification_with_delay_sidecar(self):
        data = synthetic()
        data[KEYBINDS] = LONG
        players = plant_stores(self.tmp / "synthetic" / "players", data)
        original = tree(players)
        app = self.ready(players)
        send, _ = self.start_http(app)
        status, trial = send("build", request({KBM:"100",LIMIT:"32768"}, experimental={CURVE:"linear"}))
        self.assertEqual(status, 200, trial)
        self.assertEqual(len(trial["changes"]),4)
        result = self.wait(app,app.verify(trial["trial"]))
        self.assertEqual(result["status"],"done",result["error"])
        self.assertTrue(result["result"]["ok"],result["result"])
        self.assertEqual(tree(players),original)
        staged = stage.read_snapshot(app.session.root / trial["trial"] / "staged.zip")[1]
        self.assertEqual(staged[KEYBINDS], LONG)
        self.assertEqual(editor.records(staged)[sid("68573C1D@2")]["value"], "short")
