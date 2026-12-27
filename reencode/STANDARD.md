# How the menu connects to stored settings

[Editor guide](README.md) · [Full access table](../data/editor-coverage.csv)

A menu row, a stored assignment and a writable control are different units. Quick Settings may repeat a row from another tab. One menu row may group several stored versions. A heading or in-game action may have no stored value.

| Layer | Purpose |
|---|---|
| [Menu pages](../decoder/menu_pages.tsv) | Candidate placements and original links |
| [Standard view](standard.py) and [additional rows](branches.py) | Refined links, roles, captions and placement of hidden controls |
| [Display rules](menu/display.js) | Conversion between raw units and display units, captions and visible slider steps |
| [Base rules](controls.tsv) and [expanded rules](expanded.tsv) | Direct domains and donor-only signatures validated by [catalog.py](catalog.py) and [stage.py](stage.py) |
| [Trial write signatures](experimental.tsv) | Optional trial writes guarded by [experimental.py](experimental.py) |
| [Import rules](presets.py) and [local settings](specifics.py) | Transfer eligibility, identity checks and companion records |

## Access

- **Direct** requires a matching store, section, key including suffix, kind and descriptors. Text rules also check the source comment and protected markers. The writer validates stored values even when the UI uses a different scale.
- **Copy only** permits a compatible donor record. It provides no arbitrary input box under the standard rules.
- **Read only** keeps the ordinary editor from changing that assignment directly. Special import companions are reviewed as part of the supported operation.
- **Experimental** is the user's saved-settings panel. The flask pins a setting for quick access. Pins live in local storage and have no fixed count. Pinning leaves write access unchanged. Quick Settings is a separate favorites list. A request cannot use two write paths for one record.

The `observed` basis limits tokens to a reviewed set. A menu caption alone cannot establish enum order. The `peer` basis borrows a range or choices from a related control. Such inferences need testing. Cloud rows and protected melee choices retain their restrictions.

Write access still comes only from `stage.RULES`. `standard.py` changes links, roles and notes. It never grants access. Daily Download Limit is the only writable `word32`. The list is the proven values `1024` and `65536`, shown as GB. When a waiting donor is promoted onto a partial `RULES` list, the original donor identity stays in `RESTORE_RULES` for Import choices and exact-signature copy. Manual edits stay on the partial proven list.

December 26, 2026 mapping evidence made these rows writable for the proven tokens or range only: Mouse Wheel Delay (S002, 0 to 500), Crouch Behavior (S045), Tactical Sprint Activation (S058, S166), Free Look Activation (S068), Tactical Stance Activation on keyboard (S073), Weapon Mount Activation (S079, S177), Danger Ping Behavior (S087), Aim Response Curve Type (S130), controller Mantle Assist Angle (S151), Slide/Dive Behavior (S155), Slide/Dive Activation Delay (S156, O073), Auto Move Forward (S163), ADS Stick Swap (S191), Parachute Camera Perspective (S263), Player Names (S325), Vehicle HUD Prompts (S327, 0 to 1), Telemetry Label Size (S339), Weapon Mount Exit split records (S001, S187: `off`, `instant`, `medium`), Controller Grounded Mantle (S165: `jump`, `none`), Vehicle Field of View (S254: `wide`, `narrow`; Default stays unoffered), Button Layout Preset (S096: `buttons_default`, `buttons_nomad_lefty_alt`) and Daily Download Limit (S238: `1024`, `65536`). Weapon Mount Exit now links the split records `28B0BF82@0` and `3704E632@0`. The older menu-id copies remain copy-only. Editing Vehicle Field of View changes `1ECE0A6C@1` and leaves the sibling `1ECE0A6C@0` float unchanged. Opening S254 selects the string first. O031, O032 and O264 stay off the standard menu. S076 and S178 stay read-only, and `hold_melee` stays protected.

On the synthetic reference layout, 367 assignments have Import slots and 332 qualify for Share. Pending rows stay pending until a later collection records a single isolated change and its reversal. Delay rows caption only the proven values: keyboard Ping Wheel Delay Short=`100`/`short`, controller Ping Wheel Delay Longest=`1000`/`longest`, and controller Double Tap Delay Short=`200`. Unproven numbers and the archived `default` token stay plain. The [collection protocol](../docs/RESEARCH.md#collection-protocol-for-pending-mappings) lists the remaining gaps.

## Labels and badges

**Pending** indicates missing evidence. An action, header, account setting, keybind, device label or preset can appear without a direct editor input. The code uses `MW4` for one menu reference. Labels and availability can differ across game builds. **Hidden settings** affects placement only.

**Risky** marks certain bounded settings that import rules keep local. A missing badge gives no guarantee of game acceptance or portability. Free-text device strings, for example, can lack declared limits.
