"""MW4 standard menu wiring. Links, roles and notes only: write access still comes from stage.RULES.
The editor and the import slots both use these pages. See STANDARD.md."""
import branches
from menu_paths import PAGES as DECODED

LOCAL = "g.cod26.1.0.l.txt:0:"
# Resolved relinks. A link resolves only to a record with the exact descriptors.
LINKS = {
    "S200": [LOCAL + "Brightness@0:f32:8382:7764"],
    "S215": [LOCAL + "HDRMinLum@0:f32:21772:7764", LOCAL + "HDRMaxLum@0:f32:52557:45613",
             LOCAL + "HDRGamma@0:f32:19890:21371"],
    "S223": None,
    "S224": ["s.1.0.cod26.txt:0:DxrDenoiser@0:enum:6377:7764"],
    "S230": None,
    "S242": None,
    # The first variant is selected on opening the row. Only the string follows the menu.
    "S254": ["g.cod26.1.0.b:1:1ECE0A6C@1:string:37173:11445",
             "g.cod26.1.0.b:1:1ECE0A6C@0:f32:14695:21371"],
    "S284": [LOCAL + "VoiceInputDevice@0:enum:15420:7764",
             "s.1.0.cod26.txt:0:SoundInputDevice@0:text:2059:35888"],
    "S315": [LOCAL + "HUDHorizBound@0:f32:54363:21371", LOCAL + "HUDVertBound@0:f32:54363:21371"],
    "S316": ["g.cod26.pm.1.0.b:1:CCEFA249@0:string:22331:11445",
             "g.cod26.1.0.b:1:F9E81DF9@0:string:22331:11445"],
    "S317": ["g.cod26.1.0.b:1:CCEFA249@1:string:16029:7764"],
    # December 26, 2026 mapping: Off wrote the split movement/view records. The menu-id copies stayed medium.
    "S001": ["g.cod26.1.0.b:1:28B0BF82@0:string:10209:20945",
             "g.cod26.1.0.b:1:3704E632@0:string:10209:5221"],
    "S187": ["g.cod26.1.0.b:1:28B0BF82@0:string:10209:20945",
             "g.cod26.1.0.b:1:3704E632@0:string:10209:5221"],
}
ROLES = {
    "header": "S028 S080 S081 S088 S106 S114 S123 S124 S142 S184 S194 S314 S353 S362",
    "action": "S029 S030 S107 S267 S286",
    "preset": "S026 S027 S100 S101 S203 S329",
    "account": "S278 S350 S351 S352 S354 S356",
    "keybind": "S031 S281",
    "device": "S265 S279",
    # Not shown in the MW4 menu. Only placement: access stays whatever the write rules give.
    "offmenu": "S003 S054 S077 S179 S214 S261 S299 S300 S301 S340 S355 S359 S360 S361 S368 O031 O032 O264",
}
ROLE = {rid: role for role, rids in ROLES.items() for rid in rids.split()}
# Rows still NEEDS_FOLLOWUP. They keep their read-only, copy-only or in-game control.
# Rows that stage.RULES now treats as writable are not listed here. Partial write lists
# stay shorter than the registry labels; leftover unproven choices stay unoffered.
PENDING = {
    "S041": "Mantle Assist Angle tokens other than extra_tight are unproven.",
    "S046": "Only the stored toggle token is proven.",
    "S055": "Stored jump is On. The Off token is unproven. S048 airborne stayed auto, which locks this row.",
    "S074": "On Toggle (disabled) and On Respawn (upon death) share the keyboard reset record with controller S175. Once is unproven.",
    "S076": "Dedicated melee slots disagree. Kept read-only. hold_melee stays protected.",
    "S178": "Dedicated melee slots disagree. Kept read-only. hold_melee stays protected.",
    "O078": "Archived default pairs bool false with string off on scopes 1 and 2. Enabled On is not isolated.",
    "S189": "Archived default pairs bool false with string off on scopes 1 and 2. Enabled On is not isolated.",
    "S082": "Hold, Mixed and Toggle need isolated captures. Archived ToggleQuickInventory true and ToggleQuickInventoryDynamic false is not a three-choice map.",
    "S092": "Keyboard delay is donor-only. Archived 1000 is uncaptioned. Short, Moderate and Longest need isolated keyboard captures.",
    "S103": "No stored token for the swapped layout has been observed. Preset now ends in _alt.",
    "S129": "Menu lists None, Precision and Assist over a single Boolean record. None of the three tokens is isolated.",
    "S198": "ToggleRadialWidgetGamepad is Boolean-only. Wheels Behavior S094 uses a separate KBM record.",
    "S236": "No record in the player stores.",
    "S244": "Low and High map to two records in an unproven way.",
    "S249": "Proven Water Caustics=Low Quality with wetness false. High Quality and All are unproven.",
    "S252": "Narrow, Default and Wide would follow label order. Experimental edits only.",
    "S276": "Game Chat Voice candidate 5540EDDC stayed squad. VoiceMuteStrategy wrote mute_all_but_party. Menu link stays unproven: October shape lists VoiceMuteStrategy as hidden.",
    "S311": "Larger and Largest values are unproven.",
    "S346": "Controller and Keyboard & Mouse values are unproven.",
    "S347": "My Chat Channels and Disabled tokens are unknown.",
    "O007": "Only disabled is archived. Melee and sprint stay trial-only on copy-only donor 0204AEAF@1.",
    "O009": "Copy-only donor 886A7671@1. Whole GB trial range 0–40 in experimental.tsv, not a standard write.",
    "O010": "Copy-only donor EA196973@1. Trial range matches horizontal slider in experimental.tsv.",
    "O023": "Copy-only donor E3ED959F@1. Trial range 0–180 in experimental.tsv.",
    "O024": "Copy-only donor B3E42582@1. Trial range 0–1 in experimental.tsv.",
    "O025": "Only disabled is archived. always_on stays trial-only on copy-only donor 5E0CDFE7@1.",
    "O027": "Copy-only donor 537C0362@1. Trial range 0.1–0.95 in experimental.tsv.",
    "O028": "Copy-only donor 6D34D3C6@1. Trial range 0.1–5 in experimental.tsv.",
}


def link(text):
    file, section, key, kind, a, b = text.split(":")
    return file, int(section), key, kind, int(a), int(b)


def describe(page):
    rid = page["rid"]
    if rid in PENDING:
        return dict(page, role="pending", note=PENDING[rid])
    if rid in ROLE:
        return dict(page, role=ROLE[rid])
    return page


def wire():
    pages = {}
    for rid, (page, links) in DECODED.items():
        if rid in LINKS:
            links = [link(s) for s in LINKS[rid]] if LINKS[rid] is not None else links
            page = dict(page, evidence="name" if links else "none", variants=len(links))
        pages[rid] = (describe(page), links)
    return pages


PAGES = wire()


def extras(pages, controls):
    return [describe(p) for p in branches.extras(pages, controls)]
