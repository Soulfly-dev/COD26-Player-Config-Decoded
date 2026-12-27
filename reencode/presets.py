"""Menu settings carried from another config into a draft, and the twelve-store ZIP of offline sessions."""
from collections import Counter
from io import BytesIO
import json
import re
import struct
import zipfile

import branches
import stage
import specifics
from decode import check
from menu_paths import signature
from standard import PAGES
from player_text import typed
from transfer import transfer
from recover import paired_tokens

BLOCKED = {"candidate", "none", "shared"}
ZIP_LIMIT = len(stage.FILES) * stage.MAX + 65536


# Transfer these native assignments by their own declared signatures. Do not
# translate S244/S249 into quality levels or infer one value from another.
NATIVE_IMPORT = {
    ("s.1.0.cod26.txt", 0, "ReflectionProbeRelighting@0", "i32", 42543, 9045),
    ("s.1.0.cod26.txt", 0, "ReflectionProbeHalfResolution@0", "bool", 57752, 48403),
    ("s.1.0.cod26.txt", 0, "WaterWaveWetness@0", "bool", 57752, 20945),
    ("s.1.0.cod26.txt", 0, "WaterCausticsMode@0", "enum", 41499, 11445),
}


# Visible by field name in the current UI but absent from the older menu registry.
EXTRA_MENU = {
    (stage.MAIN, 1, "C84F0EB4@0", "string", 60628, 7764): ("Controller", "Motion Sensor Function (Weapon)"),
    (stage.MAIN, 1, "F1E25BF9@0", "bool", 57752, 48403): ("Interface", "DMZ Subtitles"),
}


def catalog():
    """Pin a slot to its full schema. A missing variant never renumbers a sibling. The MW4 relinks
    in standard.py and the standard extra rows only add slots, so older shares still resolve."""
    result = {}
    ordered = sorted(PAGES.values(), key=lambda entry: not entry[0]["rid"].startswith("S"))
    for page, links in ordered:
        rid = page["rid"]
        if not (rid.startswith("S") or rid in branches.STANDARD) or page["evidence"] in BLOCKED:
            continue
        category = page["section"] if page["tab"] == "Quick Settings" else page["tab"]
        for sig in links:
            if sig not in result:
                token = rid + "-" + stage.fingerprint(stage.canonical(sig).encode())[:16]
                result[sig] = dict(slot=token, categories=[], label=branches.MW4.get(rid, page["label"]))
            if category not in result[sig]["categories"]:
                result[sig]["categories"].append(category)
    for sig, (category, label) in EXTRA_MENU.items():
        token = "menu-" + stage.fingerprint(stage.canonical(sig).encode())[:16]
        result.setdefault(sig, dict(slot=token, categories=[category], label=label))
    for sig in sorted(NATIVE_IMPORT):
        token = "native-" + stage.fingerprint(stage.canonical(sig).encode())[:16]
        result.setdefault(sig, dict(slot=token, categories=["Graphics"], label=sig[2].split("@")[0],
                                    native=True))
    check(len({v["slot"] for v in result.values()}) == len(result), "duplicate portable setting")
    return result


SLOTS = catalog()
LABELS = {info["slot"]: info["label"] for info in SLOTS.values()}


def portable(row, direct, copy=False):
    # Only reviewed menu fields. Skip device text, unplaced records, experimental inputs and
    # values the game writes itself.
    info = SLOTS.get(signature(row))
    if not info or specifics.scope(row) == "game":
        return None
    if copy and stage.copy_rule(stage.identity(row)):
        return info
    if direct and (direct["kind"] in {"bool", "i32", "f32", "enum", "string", "word32"}
                   or direct["kind"] == "text" and direct["domain"].startswith("one of ")):
        return info


def backup(data):
    """A private, reusable twelve-store ZIP. Only the selected account's config."""
    stream = BytesIO()
    with zipfile.ZipFile(stream, "w", zipfile.ZIP_DEFLATED) as z:
        for name in stage.FILES:
            z.writestr(name, data[name])
    raw = stream.getvalue()
    check(read_backup(raw) == data, "Backup verification failed.")
    return raw


def read_backup(raw):
    check(0 < len(raw) <= ZIP_LIMIT, "Invalid backup size.")
    with zipfile.ZipFile(BytesIO(raw)) as z:
        check(Counter(z.namelist()) == Counter(stage.FILES), "Choose a twelve-file COD26 backup.")
        check(all(0 < f.file_size <= stage.MAX and not f.flag_bits & 1 and
                  f.compress_type in (zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED)
                  for f in z.infolist()), "Unsupported backup member.")
        return {n: z.read(n) for n in stage.FILES}


def slots(model):
    return {c["portable"]["slot"]: (sid, c) for sid, c in model["controls"].items()
            if c.get("portable")}


def encoded(row, raw):
    # A blank passes only where the reviewed list includes it, such as the Audio Mix default.
    check(isinstance(raw, str) and len(raw) <= 255, "Invalid setting value.")
    return stage.replacement(row, typed(stage.identity(row)[3], raw))


def donor_record(row):
    """One reviewed menu record. Never embed a whole store, path or arbitrary text."""
    ident = stage.identity(row)
    check(signature(row) in SLOTS and stage.copy_rule(ident) and ident[1] == 1
          and stage.donor_allowed(row),
          "Unsupported saved choice.")
    check(row["kind"] != "string" or re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]{0,63}",row["value"]),
          "Unsupported menu token.")
    uid, scope = row["key"].split("@")
    payload = bytes.fromhex(row["raw_le"])
    return {"choice": (struct.pack("<IBHHBB",int(uid,16),int(scope),row["A"],row["B"],
                                   int(row["tag"], 16),len(payload)) + payload).hex()}


def donor_value(target, entry):
    """Independently parse and compare exactly one donor record, including its wire type."""
    check(isinstance(entry,dict) and set(entry) == {"choice"} and isinstance(entry["choice"],str)
          and 24 <= len(entry["choice"]) <= 152, "Invalid saved choice.")
    raw = bytes.fromhex(entry["choice"])
    rows, sections = stage.parse_store(target["file"], b"\x01" + raw + bytes(4))
    check(len(rows) == sections == 1 and signature(rows[0]) == signature(target)
          and rows[0]["tag"] == target["tag"] and donor_record(rows[0]) == entry,
          "Incompatible saved choice.")
    return rows[0]


def apply_choices(data, rows, entries):
    # The normal donor verifier owns eligibility, payload comparison and reverse checks.
    check(isinstance(entries,dict) and entries and entries.keys() <= rows.keys(),
          "Invalid saved choice selection.")
    parts = {n:bytearray(b"\x01") for n in stage.PROFILES}
    for sid, entry in sorted(entries.items()):
        row = donor_value(rows[sid],entry)
        parts[row["file"]].extend(bytes.fromhex(entry["choice"]))
    # Profiles without any selections must still be valid nonempty stores.
    donor = {name:bytes(raw) + bytes(4) if len(raw) > 1 else data[name] for name,raw in parts.items()}
    return transfer(data, donor, sorted(entries))


def in_write_domain(domain, raw):
    if not isinstance(domain, str) or not domain:
        return False
    if domain.startswith("one of "):
        return str(raw) in domain[7:].split(", ")
    if domain == "boolean":
        return str(raw) in ("true", "false")
    if " to " in domain:
        try:
            lo, hi = map(float, domain.split(" to "))
            return lo <= float(raw) <= hi
        except (TypeError, ValueError):
            return False
    return False


def recorded(model, rows):
    """Every menu value in another config, keyed by slot. Copy-only settings carry their exact record."""
    values = {}
    for slot, (sid, c) in slots(model).items():
        row = rows[sid]
        restore = c["access"] == "EDIT" and stage.identity(row) in stage.RESTORE_RULES
        if c["access"] == "COPY ONLY" or (restore and not in_write_domain(c.get("domain"), c["current"])):
            try:
                values[slot] = donor_record(row)
            except ValueError:
                values[slot] = None if c["access"] == "COPY ONLY" else c["current"]
        else:
            values[slot] = c["current"]
    return values


FLAG_SIGNATURES = {(stage.PROFILES[0], 1, "E2482BDC@0", "bool", 57752, 48403)}
PARENT_SIGNATURES = {(stage.PROFILES[0], 1, key, "bool", 17649, 20945)
                     for key in ("21CD51FF@1", "68F63ADB@1")}


def flags(rows):
    """Paired companion flags of a config, by store and decoded name."""
    return {(row["file"], name): (sid, row) for sid, row in rows.items()
            for name in [specifics.names(row)[1]] if name in specifics.PAIRED and signature(row) in FLAG_SIGNATURES}


def partner(row):
    """The companion flag that travels with this setting, if any."""
    if signature(row) not in PARENT_SIGNATURES:
        return None
    name = specifics.names(row)[1]
    return next((flag for flag, settings in specifics.PAIRED.items() if name in settings), None)


def preview(model, rows, values, *, private=False, found=None, theirs=None):
    """Return only compatible requested values. Never apply anything to a session.
    With found, the specifics context of another config, settings of another PC or player keep
    the local value. With theirs, the records of that config, a changed paired setting carries
    that config's companion flag."""
    available = slots(model)
    accepted, choices, skipped, companions = {}, {}, set(), {}
    mine, other = flags(rows), flags(theirs or {})
    held = {scope: set() for scope in specifics.SCOPES[1:]}
    for slot, raw in values.items():
        if slot not in available:
            skipped.add(LABELS.get(slot, "Unrecognized setting"))
            continue
        sid, c = available[slot]
        row = rows[sid]
        try:
            restore = (c["access"] == "EDIT" and isinstance(raw, dict)
                       and stage.identity(row) in stage.RESTORE_RULES)
            if c["access"] == "COPY ONLY" or restore:
                record = donor_value(row,raw)
                if record["raw_le"] != row["raw_le"]:
                    scope = found and specifics.held(row, stage.display(record), found)
                    if scope:
                        held[scope].add(c["portable"]["label"])
                        continue
                    choices[sid] = raw
                accepted[sid] = stage.display(record)
                continue
            payload = encoded(row, raw)
        except (ValueError, TypeError, OverflowError, struct.error):
            if private:
                skipped.add(c["portable"]["label"])
                continue
            raise ValueError("Invalid value for " + c["portable"]["label"] + ".") from None
        same = payload.hex() == row["raw_le"]
        scope = found and not same and specifics.held(row, raw, found)
        if scope:
            held[scope].add(c["portable"]["label"])
            continue
        # Include unchanged selections so a preset can also undo a conflicting draft.
        accepted[sid] = c["current"] if same else raw
        pair = (row["file"], partner(row))
        if not same and pair in mine and pair in other:
            (flag, local), (_, incoming) = mine[pair], other[pair]
            if signature(local) == signature(incoming) and local["raw_le"] != incoming["raw_le"]:
                companions[sid] = {flag: stage.display(incoming)}
    check(private or accepted or any(held.values()), "No compatible settings found.")
    result = dict(values=accepted, skipped=sorted(skipped))
    if found:
        result["held"] = {scope: sorted(names) for scope, names in held.items()}
    if choices:
        result["choices"] = choices
    if companions:
        result["companions"] = companions
    return result


def apply_companions(data, rows, companions, edited):
    """Write the companion flags of edited paired settings. patch_store reverse verifies each store."""
    check(isinstance(companions, dict) and companions and companions.keys() <= rows.keys(),
          "Invalid companion flags.")
    paired = {(rows[sid]["file"], partner(rows[sid])) for sid in edited if sid in rows}
    updates, report = {}, []
    for sid, raw in sorted(companions.items()):
        row = rows[sid]
        name = specifics.names(row)[1]
        check(name in specifics.PAIRED and signature(row) in FLAG_SIGNATURES and (row["file"], name) in paired
              and raw in ("true", "false"), "Unsupported companion flag.")
        new = stage.payload(row, raw == "true")
        check(new.hex() != row["raw_le"], "Companion flag has no change.")
        updates.setdefault(row["file"], {})[stage.identity(row)] = new
        report.append(dict(file=row["file"], key=row["key"], name=name, before=stage.display(row), stored=raw))
    out = dict(data)
    for name, changes in updates.items():
        out[name] = stage.patch_store(name, data[name], changes)
    return out, report


def kept(rows, incoming, donor, found=specifics.STRANGER, carried=()):
    """Differences an import leaves alone. Listed records by name, never the other config's values:
    specifics of another PC or player under kept, the rest under protected. Every other record outside
    the portable menu settings and the carried companion flags is only counted."""
    handled = {sid for sid, c in donor["controls"].items() if c.get("portable")}.union(carried)
    names, other = {scope: set() for scope in specifics.SCOPES}, 0
    for sid, row in incoming.items():
        mine = rows.get(sid)
        if sid in handled or mine and signature(mine) == signature(row) and mine["raw_le"] == row["raw_le"]:
            continue
        listed = specifics.entry(row)
        if listed:
            info = SLOTS.get(signature(row))
            label = info["label"] if info else listed["title"]
            if mine is None and not info and row["file"] in stage.TEXTS:
                label = "Unrecognized local setting"
            names[listed["scope"]].add(label)
        else:
            other += 1
    same = dict(system=found["same_pc"], player=found["same_player"])
    protected = names["game"].union(*(names[s] for s in same if same[s]))
    return dict(protected=sorted(protected), kept={s: [] if same[s] else sorted(names[s]) for s in same},
                other=other)


# A share is a sparse settings document. Never serialize a source file, a donor
# record, a display label, sender metadata or an unbounded string.
SHARE_FILE = "cod26-settings.json"
SHARE_VERSION = "cod26-settings-v1"


def shareable(control):
    return bool(control.get("portable") and not control["portable"].get("native")
                and control["access"] == "EDIT" and not control.get("local"))


def share_zip(model, rows):
    values = {}
    for slot, (sid, c) in slots(model).items():
        if not shareable(c):
            continue
        row, raw = rows[sid], c["current"]
        try:
            # A game-written value can be outside a partial manual domain.
            if encoded(row, raw).hex() == row["raw_le"]:
                values[slot] = raw
        except (ValueError, OverflowError, struct.error):
            continue
    check(values, "No supported settings to share.")
    body = stage.canonical(dict(format=SHARE_VERSION, values=values)).encode("utf-8")
    stream = BytesIO()
    with zipfile.ZipFile(stream, "w") as z:
        z.writestr(zipfile.ZipInfo(SHARE_FILE), body, compress_type=zipfile.ZIP_DEFLATED)
    raw = stream.getvalue()
    check(read_share(raw) == values, "The settings ZIP did not verify.")
    return raw


def read_share(raw):
    """Return None only for an ordinary players ZIP. Never fall back for a malformed share."""
    with zipfile.ZipFile(BytesIO(raw)) as z:
        if SHARE_FILE not in z.namelist():
            return None
        f = z.getinfo(SHARE_FILE)
        check(len(z.infolist()) == 1 and 0 < f.file_size <= stage.MAX and not f.flag_bits & 1
              and f.compress_type in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED), "Invalid settings ZIP.")
        body = z.read(f)
    try:
        sheet = json.loads(body.decode("utf-8"))
        check(isinstance(sheet, dict) and set(sheet) == {"format", "values"}
              and sheet["format"] == SHARE_VERSION and isinstance(sheet["values"], dict)
              and 0 < len(sheet["values"]) <= len(SLOTS)
              and all(k in LABELS and isinstance(v, str) and len(v) <= 255 for k, v in sheet["values"].items())
              and stage.canonical(sheet).encode("utf-8") == body, "Invalid settings document.")
    except (RecursionError, UnicodeError, ValueError):
        raise ValueError("Invalid settings document.") from None
    return sheet["values"]


def preview_share(model, rows, values):
    available = slots(model)
    for slot in values.keys() & available.keys():
        check(shareable(available[slot][1]), "Share contains a restricted setting.")
    context = dict(specifics.STRANGER, vendor=specifics.gpu_vendor(rows))
    result = preview(model, rows, values, found=context, private=True)
    result.update(match=dict(pc=False, player=False, vendor=context["vendor"]),
                  protected=[], other=0, omissions=[])
    for slot in sorted(values):
        if slot not in available or available[slot][0] not in result["values"]:
            result["omissions"].append(dict(field=LABELS[slot] + " (" + slot + ")",
                                            reason="Missing variant or unsupported value"))
    return result


def omissions(rows, incoming, result, files, local):
    """Preview by complete signature, not position. Only show receiver-known names and keys."""
    def index(records):
        return {(signature(r), r.get("tag")): (sid, r) for sid, r in records.items()}

    mine, other = index(rows), index(incoming)
    carried = {flag for group in result.get("companions", {}).values() for flag in group}
    carried.update(paired_tokens(rows, result["values"]))
    details = []
    for key in sorted(mine.keys() | other.keys(), key=str):
        sig, tag = key
        file, section, field, kind, a, b = sig
        sid, row = mine.get(key, (None, None))
        incoming_row = other.get(key, (None, None))[1]
        if row is None:
            reason = "Source only or incompatible signature"
        elif incoming_row is None:
            reason = "Destination only or incompatible signature"
        elif row["raw_le"] == incoming_row["raw_le"] or sid in carried:
            continue
        elif sid in result["values"]:
            if sid in result.get("choices", {}):
                continue
            encoded_value = encoded(row, result["values"][sid]).hex()
            if encoded_value == incoming_row["raw_le"]:
                continue
            reason = "Destination formatting retained"
        elif specifics.scope(row):
            reason = "Protected " + specifics.scope(row) + " setting"
        elif key[0] in FLAG_SIGNATURES:
            reason = "No paired change"
        elif sig not in SLOTS:
            reason = "No approved menu link"
        elif sig[:4] not in stage.RULES and not stage.copy_rule(sig[:4]):
            reason = "No approved writer"
        else:
            reason = "Unsupported value or incompatible rule"
        # Donor-only native field names can be arbitrary text.
        label = SLOTS.get(sig, {}).get("label") or (specifics.names(row)[1] if row else None)
        if row is None and file in stage.TEXTS and sig not in SLOTS:
            field = "unrecognized text setting"
        title = (label + " · " if label else "") + f"{file} · {section} · {field} · {kind} · {a}/{b}"
        details.append(dict(field=title, reason=reason))
    for file in stage.EXTRA:
        if files[file] != local[file]:
            details.append(dict(field=file, reason="Whole file excluded from Import"))
    return details
