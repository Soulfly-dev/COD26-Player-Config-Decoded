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
    "S074": "Stayed disabled while activation is Off. Other Tactical Stance Behavior tokens are unproven.",
    "S175": "Proven disabled=Toggle, upon death=On Respawn. Once is unproven.",
    "S076": "Dedicated melee slots disagree. Kept read-only. hold_melee stays protected.",
    "S178": "Dedicated melee slots disagree. Kept read-only. hold_melee stays protected.",
    "O078": "Mixed Boolean and text records. The in-game mapping is unproven.",
    "S189": "Mixed Boolean and text records. The in-game mapping is unproven.",
    "S082": "Hold, Mixed and Toggle map to two records in an unproven way.",
    "S092": "Delay values are not mapped to the in-game choices.",
    "S197": "Proven Short=200. Other delay values are unproven.",
    "S093": "Proven Short=100 with token short. Archived 250/default stays uncaptioned. Other Ping Wheel Delay values are unproven.",
    "S196": "Proven Longest=1000 with token longest. Archived 250/default stays uncaptioned. Other Ping Wheel Delay values are unproven.",
    "S103": "No stored token for the swapped layout has been observed. Preset now ends in _alt.",
    "S129": "A three-choice control over a Boolean record. Mapping unproven.",
    "S141": "Weapon C84F0EB4@0 always_on with Weapon On and camera 37E2A820@1 ads_or_offhand with Camera ADS/Equipment. Paired change, not isolated.",
    "S198": "No MW4 declaration exists for the controller record.",
    "S236": "No record in the player stores.",
    "S244": "Low and High map to two records in an unproven way.",
    "S249": "Proven Water Caustics=Low Quality with wetness false. High Quality and All are unproven.",
    "S252": "Narrow, Default and Wide would follow label order. Experimental edits only.",
    "S276": "Game Chat Voice candidate 5540EDDC stayed squad. VoiceMuteStrategy wrote mute_all_but_party. Menu link stays unproven: October shape lists VoiceMuteStrategy as hidden.",
    "S292": "Proven 0=Default, 1=Larger. Largest is unproven.",
    "S308": "Proven 0=Default, 1=Larger. Largest is unproven.",
    "S310": "Proven 1=Default, 1.4=Largest. Larger is unproven.",
    "S311": "Larger and Largest values are unproven.",
    "S346": "Controller and Keyboard & Mouse values are unproven.",
    "S347": "My Chat Channels and Disabled tokens are unknown.",
    "O007": "Only the stored token is proven.",
    "O009": "No reviewed slider range.",
    "O010": "No reviewed slider range.",
    "O023": "No reviewed slider range.",
    "O024": "No reviewed slider range.",
    "O025": "Only the stored token is proven.",
    "O027": "No reviewed slider range.",
    "O028": "No reviewed slider range.",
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
