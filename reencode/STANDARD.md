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
- **Experimental** is the user's saved-settings panel. The flask pins a setting for quick access. Pins live in the app's data folder and have no fixed count. Pinning leaves write access unchanged. Quick Settings is a separate favorites list. It starts from the in-game favorites, and the star adds or removes a setting.
- **Experimental edits** is an opt-in toggle, always shown in the side navigation. It unlocks trial writes on some copy-only and read-only records and extra dropdown choices on standard controls. Visibility comes from **Hidden settings** in the normal menu layout, not from the Experimental panel. The toggle alone grants no write access. A request cannot use two write paths for one record.

The `observed` basis limits tokens to a reviewed set. A menu caption alone cannot establish enum order. The `peer` basis borrows a range or choices from a related control. Such inferences need testing. Cloud rows and protected melee choices retain their restrictions.

Standard writes require a matching rule in `stage.RULES`. Import retains the original donor signatures for promoted rows. The matching record must also pass the donor value checks. Experimental choices have a separate allowlist. The recipient can opt into shared experimental changes.

## December 26 menu captures

The earlier mapping pass covered Mouse Wheel Delay, crouch, Tactical Sprint, vehicle free look, Tactical Stance activation, Weapon Mount activation and exit, Danger Ping, aim response curve, controller mantle and slide controls, Auto Move Forward, ADS Stick Swap, Button Layout, vehicle FOV, parachute camera, names, vehicle HUD prompts, download limit and telemetry. Partial lists remain intentional.

| Control | Ordinary choices added or reviewed | Evidence and scope |
|---|---|---|
| Keyboard Ping Wheel Delay S093 | Moderate `250/default`, Short `100/short` | `68573C1D` at scopes 1 and 2 |
| Controller Ping Wheel Delay S196 | Moderate `250/default`, Longest `1000/longest` | `123E1F55` at scopes 1 and 2 |
| Controller Double Tap Danger Ping Delay S197 | Moderate 350, Short 200 | Separate integer `13A2530E@1` |
| Controller Tactical Stance Behavior S175 | Toggle, On Respawn | `disabled` and `upon death` including the space |
| Subtitles Size S292 and S308 | Default 0, Larger 1 | One shared record `505AA796@0` |
| Menu Text Size S310 | Default 1, Largest 1.4 | Desktop float only. The handheld record remains independent |
| Motion Sensor Function Behavior | Camera Off or ADS/Equipment, Weapon Off or On | Two named records changed in the same capture. Each writes independently. Verify isolation in a future capture |
| DMZ Subtitles | Off or On | Player reported the separate submenu switch. The matching field is Boolean |
| Daily Download Limit S238 | 1 through 64 GB in whole GB | Inferred step. Only the endpoints were captured. Each GB maps to 1024 stored MB |
| Vehicle FOV S254 | Wide, Narrow, Default | October supplies `default` on the same string signature. The sibling float stays unchanged |
| Parachute Auto Deploy | Adds `once` to three existing lists | Exact October tokens on `849DEB18@1`, `D3297631@1` and `67DCB58A@1`. No inferred caption |

The Moderate captions combine reported starting labels with earlier saves. The delay pairs require a recognized starting combination and matching descriptors. Missing, mismatched or unfamiliar pairs have no writer. Zero is excluded. Both records appear in the generated audit and both are verified during recovery. The editor never writes the string separately.

Weapon Mount Exit uses `28B0BF82@0` and `3704E632@0`. The four legacy delays are under hidden combat controls. S244 and S249 expose the four independent native assignments. Their combined quality presets remain unresolved. O031, O032 and O264 stay outside the standard menu. Dedicated melee and `hold_melee` remain protected.

On the reference layout, backup and folder imports have 372 slots. [Share settings](README.md#import-and-sharing) supports up to 868 assignments, including compatible native graphics components. The [collection protocol](../docs/RESEARCH.md#collection-protocol-for-pending-mappings) lists the remaining gaps.

## Labels and badges

Tags show in the details panel and in filters. Rows show them only with **Developer details** on, on the same line as the setting name. Extra tags collapse to a count when the row is too narrow. With **Experimental edits** also on, the trial range note stays on that same line and truncates when it does not fit. Developer notes such as Unlinked stay on that line as well. Labels, meanings and colors come from `TAGS` in [state.js](menu/state.js).

| Tag | Meaning | Source |
|---|---|---|
| Candidate | The name is a likely match that is not confirmed | Name status `candidate` |
| Unidentified | No known name matches the record | Name status `unidentified` |
| Risky | Tied to this PC or account and held back on import | `specifics.risky` |
| Inferred range | Limits come from older menus or related settings | Trial guides `Inferred range` and `Estimated range` |
| Experimental | Some or all values need **Experimental edits** | Any trial guide |
| Copy only | Takes a matching saved value | Standard access |
| Read only | No reviewed rule allows a standard edit | Standard access |
| Pending | More evidence is needed before every choice can be edited | Menu role `pending` |
| Hidden | Listed in its category only with **Hidden settings** on | Menu placement |

**Pending** indicates missing evidence. An action, header, account setting, keybind, device label or preset can appear without a direct editor input. The code uses `MW4` for one menu reference. Labels and availability can differ across game builds. **Hidden settings** affects placement only.

**Risky** marks certain bounded settings that import rules keep local. A missing badge gives no guarantee of game acceptance or portability. Free-text device strings, for example, can lack declared limits.
