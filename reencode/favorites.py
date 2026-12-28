"""Read-only Quick Settings navigation from the matched COD26 favorites container."""
import struct

from decode import read
from identifiers import OPTIONS
from layouts import ddl, FAVORITES_ARCHIVE
from option_registry import BY_TOKEN

FILE = "favoritesettings.cod26.2.cdb"
LISTS = ("PC Controller", "PC Keyboard & Mouse", "Console Controller", "Console Keyboard & Mouse")
# Current verified signatures for aliases whose older registry profile does not
# match the current store, or whose token has no historical registry profile.
ALIASES = {
    "input_method": ("g.cod26.1.0.l.txt/0/EnableGamepad@0/bool", 57752, 48403),
    "fov": ("g.cod26.1.0.l.txt/0/Fov@1/f32", 65095, 45350),
    "mouse_acceleration": ("g.cod26.1.0.l.txt/0/MouseAcceleration@1/f32", 24278, 7764),
    "mouse_horz_sens": ("g.cod26.1.0.l.txt/0/MouseHorizontalSensibility@0/f32", 12088, 6692),
    "invert_pitch_kbm": ("g.cod26.1.0.l.txt/0/MouseInvertPitch@0/bool", 57752, 48403),
    "film_grain_atten": ("g.cod26.1.0.b/1/13B89782@0/f32", 54363, 47620),
    "gyro_behavior_weapon_sensitivity_ads": ("g.cod26.1.0.b/1/F219A5F3@0/f32", 14695, 21371),
    "gyro_behavior_weapon_sensitivity_hip": ("g.cod26.1.0.b/1/DA7755F4@0/f32", 14695, 21371),
}


def shown(model):
    """The one favorites list the game shows: the PC list for the saved aiming input device.

    Handheld-only records are not shown in the PC quick list even when a token remains in the file.
    """
    lists = model["favorites"]
    if not lists:
        return []
    controls = model["controls"]
    gamepad = any(c["name"] == "EnableGamepad" and str(c["current"]).lower() == "true" for c in controls.values())
    label = "PC Controller" if gamepad else "PC Keyboard & Mouse"
    linked = {sid for p in model["pages"] + model["extras"] for sid in p["ids"]}
    for part in lists:
        if part["label"] == label:
            return [dict(part, ids=[sid for sid in part["ids"]
                                    if sid in linked and not controls[sid]["name"].endswith("_Handheld")])]
    return []


def seeds(model):
    """Settings Quick Settings shows before the user's own stars: resolved favorites, else the old shortcuts."""
    found = [sid for part in shown(model) for sid in part["ids"]]
    found = found or [sid for p in model["pages"] if p["tab"] == "Quick Settings" for sid in p["ids"]]
    return list(dict.fromkeys(found))


def lists(data, pages, controls):
    """Return resolved selectors, never raw token IDs or inferred preference values."""
    payload = data.get(FILE, b"")
    if len(payload) != 519 or ddl(payload) != FAVORITES_ARCHIVE:
        return []
    try:
        read(FILE, payload, "Favorites")
    except ValueError:
        return []
    eligible = {sid for p in pages if p["evidence"] not in ("candidate", "shared", "none")
                for sid in p["ids"] if controls[sid]["confidence"] not in ("candidate", "unidentified")}
    by_id = {}
    for sid in sorted(eligible):
        c = controls[sid]
        if ".pm." not in c["file"]:
            by_id.setdefault(c["key"].split("@")[0], []).append(sid)

    def resolve(token):
        alias = ALIASES.get(OPTIONS.get(token, {}).get("option"))
        if alias:
            sid, a, b = alias
            c = controls.get(sid, {})
            return sid if sid in eligible and (c.get("a"), c.get("b")) == (a, b) else None
        ids = by_id.get(BY_TOKEN.get(token, {}).get("id"), [])
        return ids[0] if len(ids) == 1 else None

    result = []
    for index, label in enumerate(LISTS):
        ids, unresolved, occupied = [], 0, 0
        for number in struct.unpack_from("<15Q", payload, 38 + index * 120):
            if not number:
                continue
            occupied += 1
            sid = resolve(f"{number:016X}")
            if sid is None:
                unresolved += 1
            elif sid not in ids:
                ids.append(sid)
        result.append(dict(label=label, ids=ids, unresolved=unresolved, occupied=occupied))
    return result
