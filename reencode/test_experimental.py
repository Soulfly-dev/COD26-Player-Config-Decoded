"""Offline trials are scoped by exact signatures, never by a similar label."""
from collections import Counter
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import menu_editor as editor
import experimental as exp
import stage
from test_stage import example, frame, item, alternate
from transfer import differences
from player_text import typed


def selection(**fields):
    return {"edits": {}, "copies": [], "experimental": fields}


def fixtures():
    base = example()
    args = []
    for (_, _, key, kind, a, b), guide in exp.CATALOG.items():
        uid, scope = key.split("@")
        value = {"f32": 1.0, "i32": 100, "bool": False, "string": "example", "word32": 0}[kind]
        if "bounds" in guide:
            value = guide["bounds"][0]
        if "choices" in guide:
            values = (stage.RULES[(exp.MAIN, 1, key, kind)]["domain"][7:].split(", ")
                      if guide.get("supplement") else guide["choices"])
            value = typed(kind, values[0])
        args.append(item(int(uid, 16), int(exp.TAGS[kind][0], 16),
                         stage.payload({"kind": kind}, value), a, b, int(scope)))
    args.append(item(0x123E1F55, 6, bytes(4), 2139, 58861, 1))
    args.append(item(0x123E1F55, 9, b"test\0", 1, 1, 2))
    base[exp.MAIN] = frame(*args) + frame() + frame()
    return base


def alternate_trial(c):
    t = c["trial"]
    if c["kind"] == "bool":
        return "true" if c["current"] == "false" else "false"
    choices = t.get("choices") or t.get("bounds", [1, 2])[:2]
    def packed(x):
        return stage.payload(c, typed(c["kind"], str(x)))
    return next(str(x) for x in choices if packed(x) != packed(c["current"]))


class Trials(unittest.TestCase):
    def test_catalog_and_conversions(self):
        state = editor.model(fixtures())
        guides = {c["key"]: c["trial"] for c in state["controls"].values() if "trial" in c}
        self.assertEqual(len(guides), 333)
        self.assertEqual(Counter(g["basis"] for g in guides.values()),
                         {"Inferred range": 22, "Inferred choices": 1, "Historical choices": 1,
                          "Older menu estimate": 5, "Boolean": 153, "Raw only": 6, "Related controls": 6,
                          "Estimated range": 29, "Packed color": 20, "Candidate choices": 90})
        for key, bounds in [("72EB9C13@0", [0.1, 1, 0.01]), ("B234EA85@0", [0.1, 1, 0.005]),
                            ("BB399740@0", [0.1, 2, 0.01]), ("EF81447C@0", [0.5, 1.5, 0.0025]),
                            ("106B7D09@0", [0.5, 5, 0.025]), ("D4261084@0", [60, 120, 1])]:
            self.assertEqual(guides[key]["bounds"], bounds)
        for a, b in exp.PAIRS:
            left, right = guides[a + "@0"], guides[b + "@0"]
            self.assertEqual(left["paired"], b + "@0")
            self.assertEqual(left["bounds"], right["bounds"])
        self.assertEqual(guides["084E1D42@0"]["scale"], 400)
        self.assertEqual(guides["C5899DFD@0"]["scale"], 300)
        self.assertNotIn("123E1F55@2", guides)

    def test_all_trials_isolated(self):
        base = fixtures()
        rows = editor.records(base)
        controls = editor.model(base)["controls"]
        for sid, c in controls.items():
            if "trial" not in c:
                continue
            with self.subTest(key=c["key"]):
                value = alternate_trial(c)
                with self.assertRaises(ValueError):
                    editor.assemble(base, None, {"edits": {sid: value}, "copies": []})
                out, audit = editor.assemble(base, None, selection(**{sid: value}))
                self.assertEqual([x["id"] for x in audit["changes"]], [sid])
                after = editor.records(out)
                self.assertEqual([k for k in rows if rows[k]["raw_le"] != after[k]["raw_le"]], [sid])
                self.assertEqual([f for f in out if out[f] != base[f]], [exp.MAIN])

    def test_malformed_wrong_scope_and_conflicts(self):
        base = fixtures()
        ids = {r["key"]: sid for sid, r in editor.records(base).items()}
        for key, values in [("4D934C4D@0", ["", "-1", "nan", "1e-500", "1e-60", "1e500", "1e50", True]),
                            ("A3C1877A@0", ["0.5"]), ("D4261084@0", ["59", "121"]),
                            ("123E1F55@1", ["1.5", "-1", "2147483648"]), ("123E1F55@2", ["1"]),
                            ("C68F23E3@0", ["0", "false"])]:
            for value in values:
                with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                    editor.assemble(base, None, selection(**{ids[key]: value}))
        sid = ids["D4261084@0"]
        for bad in [sid.replace("/1/", "/2/"), sid.replace("@0", "@1"), sid.replace("f32", "i32"),
                    sid.replace(".1.0.", ".pm.1.0."), "s.1.0.cod26.txt/0/ConfigCloudStorageEnabled@0/bool"]:
            with self.assertRaises(ValueError):
                editor.assemble(base, None, selection(**{bad: "80"}))
        for conflict in [dict(edits={sid: "80"}), dict(copies=[sid])]:
            with self.assertRaises(ValueError):
                editor.assemble(base, None, dict(selection(**{sid: "80"}), **conflict))
        old = editor.records(base)[sid]
        for field in ("A", "B", "section", "kind", "tag", "file"):
            self.assertIsNone(exp.match(dict(old, **{field: "changed"})))

    def test_guides_are_not_forced_and_tags_are_pinned(self):
        base = fixtures()
        rows = editor.records(base)
        sid = next(s for s, row in rows.items() if row["key"] == "E48A0995@1")
        # A peer estimate must not snap or clamp the user's stored value.
        out, _ = editor.assemble(base, None, selection(**{sid: "4.125"}))
        self.assertEqual(stage.display(editor.records(out)[sid]), "4.125")
        # Same key, new descriptor. Both the browser and writer lose access.
        raw = bytearray(base[exp.MAIN])
        start = rows[sid]["offset"]
        raw[start - 6] ^= 1
        base[exp.MAIN] = bytes(raw)
        self.assertNotIn("trial", editor.model(base)["controls"][sid])
        with self.assertRaises(ValueError):
            editor.assemble(base, None, selection(**{sid: "1.25"}))

    @unittest.skipUnless(os.getenv("COD26_PACK"), "set COD26_PACK for private archive tests")
    def test_real_and_mixed_replay(self):
        path = Path(os.environ["COD26_PACK"])
        original = stage.fingerprint(path.read_bytes())
        data = stage.read_snapshot(path, "Live")[1]
        donor = stage.read_snapshot(path, "Oct", profiles_only=True)[1]
        controls = editor.model(data, donor)["controls"]
        trials = {sid: alternate_trial(c) for sid, c in controls.items() if c.get("trial")}
        self.assertEqual(len(trials), len(exp.CATALOG))
        self.assertEqual(Counter(controls[k]["kind"] for k in trials),
                         {"f32": 72, "bool": 153, "i32": 38, "string": 50, "word32": 20})
        direct = {editor.key(e): str(alternate(e)).lower() if e["kind"] == "bool" else str(alternate(e))
                  for e in stage.inspect(data)["controls"]}
        copies = [sid for sid in differences(data, donor) if sid not in trials and sid not in direct]
        manual = {sid: value for sid, value in direct.items() if sid not in trials}
        sidecars = sum(controls[sid]["key"] in stage.PING_PAIRS for sid in manual)
        with TemporaryDirectory() as root:
            for request, count in [(selection(**trials), len(trials)),
                                   (dict(edits=manual, copies=copies, experimental=trials),
                                    len(manual) + len(copies) + len(trials) + sidecars)]:
                trial = editor.build(data, donor, request, root)
                self.assertEqual(len(trial["changes"]), count)
                folder = Path(root) / trial["trial"]
                editor.verify(data, donor, folder)
                out = stage.read_snapshot(folder / "staged.zip")[1]
                if count == len(trials):
                    self.assertEqual([name for name in out if data[name] != out[name]], [exp.MAIN])
                self.assertTrue(all(data[n] == out[n] for n in stage.EXTRA))
        self.assertEqual(stage.fingerprint(path.read_bytes()), original)
