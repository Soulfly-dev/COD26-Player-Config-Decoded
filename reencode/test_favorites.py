"""Synthetic favorite containers; no account data or writes to favorites."""
import struct
import unittest
import zlib

import menu_editor as editor
import favorites
from identifiers import option_id
from layouts import FAVORITES_ARCHIVE
from test_stage import container
from test_transfer import synthetic


def with_favorites(data, entries, archive=FAVORITES_ARCHIVE):
    buf = bytearray(container(519))
    struct.pack_into("<Q", buf, 19, int(archive, 16))
    for slot, token in entries:
        struct.pack_into("<Q", buf, 38 + slot * 8, int(token, 16))
    struct.pack_into("<I", buf, 12, zlib.crc32(buf[16:]))
    return dict(data, **{favorites.FILE: bytes(buf)})


class FavoritesTests(unittest.TestCase):
    def test_resolve_independent_lists_and_leave_unknown_tokens_unresolved(self):
        base = with_favorites(synthetic(), [
            (0, option_id("look_horz_sens")),
            (1, option_id("fov")),
            (2, "0123456789ABCDEF"),
            (3, option_id("look_horz_sens")),
            (15, option_id("mouse_acceleration")),
            (31, option_id("gyro_behavior_weapon_sensitivity_hip")),
        ])
        original = base.copy()
        m = editor.model(base)
        lists = favorites.lists(base, m["pages"] + m["extras"], m["controls"])
        self.assertEqual([(p["occupied"], len(p["ids"]), p["unresolved"]) for p in lists],
                         [(4, 2, 1), (1, 1, 0), (1, 1, 0), (0, 0, 0)])
        self.assertEqual([m["controls"][sid]["name"] for sid in lists[0]["ids"]],
                         ["HorizontalStickSensitivity", "Fov"])
        self.assertEqual(m["controls"][lists[2]["ids"][0]]["access"], "READ ONLY")
        # The editor shows only the list for the saved aiming input device.
        self.assertEqual([p["label"] for p in m["favorites"]], ["PC Keyboard & Mouse"])
        self.assertEqual(m["favorites"][0]["ids"], lists[1]["ids"])
        pad = dict(base, **{"g.cod26.1.0.l.txt": base["g.cod26.1.0.l.txt"].replace(
            b"EnableGamepad@0;57752;48403 = false", b"EnableGamepad@0;57752;48403 = true")})
        self.assertEqual([p["label"] for p in editor.model(pad)["favorites"]], ["PC Controller"])
        self.assertEqual(base, original)
        self.assertNotIn("0123456789ABCDEF", str(lists))

    def test_seeds_are_resolved_favorites_or_the_old_shortcuts(self):
        base = with_favorites(synthetic(), [(0, option_id("fov")), (15, option_id("fov")), (16, option_id("mouse_horz_sens"))])
        names = [sid.split("/")[-2] for sid in favorites.seeds(editor.model(base))]
        self.assertEqual(names, ["Fov@1", "MouseHorizontalSensibility@0"])
        plain = editor.model(with_favorites(synthetic(), []))
        old = {sid for p in plain["pages"] if p["tab"] == "Quick Settings" for sid in p["ids"]}
        self.assertTrue(old)
        self.assertEqual(set(favorites.seeds(plain)), old)

    def test_invalid_crc_unknown_schema_and_descriptor_drift(self):
        data = synthetic()
        entries = [(0, option_id("fov")), (1, option_id("mouse_horz_sens")), (2, option_id("invert_pitch_kbm"))]
        base = with_favorites(data, entries)
        m = editor.model(base)
        sid = favorites.lists(base, m["pages"] + m["extras"], m["controls"])[0]["ids"][0]
        self.assertTrue(sid.endswith("Fov@1/f32"))
        m["controls"][sid]["b"] += 1
        drifted = dict(m["controls"], **{sid: dict(m["controls"][sid], b=m["controls"][sid]["b"] + 1)})
        self.assertEqual(favorites.lists(base, m["pages"] + m["extras"], drifted)[0]["unresolved"], 1)
        bad = bytearray(base[favorites.FILE]); bad[50] ^= 1
        # Optional favorites are not needed to render the standard menu.
        self.assertEqual(favorites.lists(dict(base, **{favorites.FILE:bytes(bad)}), m["pages"], m["controls"]), [])
        self.assertEqual(favorites.lists(with_favorites(data, entries, archive="0123456789ABCDEF"),
                                         m["pages"], m["controls"]), [])

    def test_handheld_favorite_stays_in_quick_settings_list(self):
        base = with_favorites(synthetic(), [
            (0, option_id("rumble")),
            (1, option_id("rumble_handheld")),
            (2, option_id("look_horz_sens")),
        ])
        pad = dict(base, **{"g.cod26.1.0.l.txt": base["g.cod26.1.0.l.txt"].replace(
            b"EnableGamepad@0;57752;48403 = false", b"EnableGamepad@0;57752;48403 = true")})
        resolved = favorites.lists(pad, editor.model(pad)["pages"] + editor.model(pad)["extras"],
                                   editor.model(pad)["controls"])[0]["ids"]
        shown = favorites.shown(editor.model(pad))[0]["ids"]
        self.assertEqual(shown, resolved)
        self.assertEqual([editor.model(pad)["controls"][sid]["name"] for sid in shown],
                         ["Rumble", "Rumble_Handheld", "HorizontalStickSensitivity"])
