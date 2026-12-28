# Evidence and research methods

[Unresolved records](../data/UNRESOLVED.md) · [Name dictionary](../decoder/names.tsv) · [Evidence sources](../decoder/sources.json) · [Contributing](../CONTRIBUTING.md)

## Which evidence answers which question?

| Question | Evidence to check |
|---|---|
| Which record is this? | Store, section, ID, suffix, type, descriptors and length. [Profile format](FORMAT.md) |
| Does a spelling match? | Recompute the profile ID, then check the dictionary's schema and evidence. [Lookup code](../decoder/identifiers.py) |
| Where is it in the UI? | [Menu associations](../data/menu-profile-evidence.csv), [historical option registry](../decoder/option_registry.tsv) and [menu links](../decoder/menu_pages.tsv) |
| Can the editor change it? | [Standard rules](../reencode/STANDARD.md) and [trial write notes](../reencode/EXPERIMENTAL.md) |
| Did the change persist? | Compare separate before, staged and post-exit captures by exact signature. Track manual changes separately. |
| Does it affect gameplay? | Repeated controlled measurements in a specified game build, mode and input device |

A record is one stored occurrence. One ID can appear multiple times. For example, `60B73FCE` occurs in main and PM, so the open record count exceeds the open ID count by one. `PingWheelDelayGpad@1` holds an integer while `PingWheelDelayGpad@2` holds a string. Combining them would lose information.

## Reproduce a candidate search

1. Start with the [open list](../data/UNRESOLVED.md). Inspect the surrounding records in the [profile layouts](../decoded/). Keep device, mode and suffix variants separate.
2. Look for literal identifiers in public profile accessors and option bundles. [Source evidence](../data/upstream-field-evidence.csv) retains the source spelling, including capitalization. [sources.json](../decoder/sources.json) maps source keys to specific upstream revisions.
3. For a local dictionary scan, use the command below. The scanner reads CSV or plain text and can inspect local Lua references. Supply your own source files.
4. For a targeted brute-force spelling search, start from observed setting stems, device suffixes such as `Gpad` and `KBM`, or mode suffixes such as `_mp` and `_wz`. Test literal candidates against the outstanding IDs. Check sibling IDs, profile types and independent sources before proposing a match. Preserve ambiguous results separately.
5. In [names.tsv](../decoder/names.tsv), a source key points to historical evidence. Labels such as `paired`, `family` and `lexical` indicate how a spelling was inferred. Collisions remain possible. Menu aliases, identical values and nearby records alone are insufficient to name a field.

```sh
python -B tools/scan_reference_names.py /path/to/HashIndex/hashes/global/bo7.csv --lua-root /path/to/luafile/ui/utils > candidates.csv
```

The menu tokens use a separate [64-bit slot layout](MENU-FORMAT.md). The catalog covers 250 populated favorite and preset entries across COD25 and COD26. Repeated slots count separately. A token identifies an option. The meaning of its preset code still depends on the associated control.

## Corrections worth keeping

- `86F953E6` matches `AimResponseCurveAdjustAccelValue`. The editor can display the more familiar slope-scale alias.
- `1ECE0A6C` matches `VehicleFOVScale`. The distinct `WeaponFOVScale` record is `A3C1877A`.
- `4772421C` has a [historical bitmask interpretation](../decoder/DLOG.md). Its name and the presence of account flags cannot establish server-side use.
- Descriptor B can support a candidate default. The search space and collisions limit that inference. Matching descriptors do not prove a slider range, default, unit or effect.

## Collection protocol for pending mappings

Offline scans of the public dictionary and historical COD25 layouts found no new confirmed names for the 51 unresolved IDs. Thirty-two of those IDs still share suffix, type and descriptors with the archived COD25 layouts. Shared signatures do not establish names. The archived COD25 and COD26 snapshots also store the same Ping Wheel Delay pair `250`/`default`, the same custom-button bytes, and the same gyro, keybind-preset, DMZ-subtitles and voice-mute values. Those matching snapshots are starting values, not isolated menu mappings. Fifty-seven named preset tokens occur in both titles; 27 of them store different code bytes. A matching token still does not prove a code's meaning.

The December 26 account of the menu transitions identifies Moderate as the starting label for the three delays below. Values come from archived saves. This association still deserves an isolated reversal. The editor exposes complete observed pairs and rejects unfamiliar or inconsistent pairs. See [standard rules](../reencode/STANDARD.md).

Use copied folders only. Leave the live players folder, the December 26 archive and any private checkout unchanged. Keep `hold_melee` protected. Keep S076 and S178 read-only.

1. Copy the players folder. Record the game build, input device and starting values for every linked signature, including integer and string siblings, handheld copies and native companion records.
2. Change one in-game control to one unproven choice. Leave every other setting alone. Collect keyboard and controller rows separately.
3. Exit the game, copy the folder again, and decode both copies. Record the exact store, section, key, kind, descriptors and stored token or number.
4. Reverse the same control to the starting choice, exit, copy and decode again. The reversed copy must restore the original bytes for those signatures.
5. Repeat for each remaining choice. Record all companion changes. A reproducible pair can have a joint rule once both components and the allowed combinations are established.
6. Promote candidate values only after confirming the token, scope and role. Document any inference that remains, including display units and intermediate steps.

Collect these gaps with that protocol:

| Gap | Current evidence | What remains unproven |
|---|---|---|
| Ping Wheel Delay S093 / S196 | Both start at Moderate 250/default. Keyboard Short 100/short. Controller Longest 1000/longest. | Isolate keyboard Longest, controller Short and any Off choice. Zero reverted. Record the token and integer together |
| Double Tap Danger Ping Delay S092 / S197 | Controller Moderate 350 and Short 200. Keyboard stores 1000. | Controller Off and Longest. Determine whether S092 actually has an active menu control on keyboard |
| Custom Button Layout | `GpadCustomButtonsConfigEnabled`=`true`, `GpadCustomButtonsConfigBase`=`buttons_default` and opaque `GpadCustomButtonsConfig` stay read-only. The archived 16-byte payload matches COD25. | Enable token, base preset and the opaque layout bytes after an isolated custom-layout change |
| Gyro behavior | Camera 37E2A820@1 and weapon C84F0EB4@0 now have independent choices from the simultaneous capture. | Change each separately, especially ADS Only and Hip Only. Record whether the other follows |
| Keybinds Preset S031 | `C207E27F@1`=`0` displays Default and stays a read-only keybind role | Other stored preset codes, their menu labels, and whether a preset write also rewrites the keybind file |
| Menu Text Size S310 | `ECAD2BCF@0` `1`=Default, `1.4`=Largest. Handheld `25FB84E2@0` stores `1.4` in the same snapshot. | Intermediate Larger value, and whether the handheld copy follows the desktop row |
| Subtitles DMZ | Dedicated Boolean F1E25BF9@0 and player-confirmed submenu entry. Co-Op uses SubtitlesOB. | Isolate the switch and check whether the parent setting changes |
| Game Chat Voice S276 / Voice Mute Strategy | S276 is Game Chat Voice. Candidate `5540EDDC` stayed `squad`. Hidden `VoiceMuteStrategy` wrote `mute_all_but_party`. | Isolated Game Chat Voice tokens, and a menu link for VoiceMuteStrategy. October shape lists VoiceMuteStrategy as hidden |
| Static Reflection / Water companions S244 / S249 | Archived Static Reflection is relighting `4` with half-resolution false. Archived Water is caustics Off with wetness false. Water Caustics Low Quality was recorded with wetness false. Four native Import slots exist. | Parent quality mappings, High Quality, All, and whether Wave Wetness follows the wetness flag. Share checks each native component independently |

## Historical notes

The following links pin the December 21 public tree. Counts and paths there describe that checkpoint. The [current generated reference](../data/README.md) takes precedence.

- [Progress and recovered families](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/PROGRESS.md)
- [BO7 source, COD Settings Changer, Atian tools and Warzone Settings Manager comparison](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/UPSTREAM-REFERENCES.md)
- [Dictionary scan results](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/REFERENCE-SCAN.md)
- [Earlier offline editor scope](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/REENCODING.md)

### Individual keyboard bindings

A menu capture establishes which actions are displayed, but does not establish
how they are serialized. For a controlled study, collect a copied player folder
with the game closed, record the visible action, slot and original key, change
only that binding through the game, close the game, and capture a second copy.
Use a previously unused ordinary key or clear a secondary binding only when
the UI permits it. Repeat with a different key for the same action, then a
different action and an original-value restoration. Compare the complete
`keybinds.cod26.kb` bytes, the preset assignment and all other changed files.
Retain the original archives and use naming that identifies the action and
slot without account identifiers. Do not infer a fixed row width or binding
count from the 297-byte observation; compare repeatable byte changes first.
A complete menu transcript and independently repeatable samples are required
before introducing binding-level readers or writers.
