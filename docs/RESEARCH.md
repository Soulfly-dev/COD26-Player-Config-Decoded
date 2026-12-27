# Evidence and research methods

[Unresolved records](../data/UNRESOLVED.md) · [Name dictionary](../decoder/names.tsv) · [Evidence sources](../decoder/sources.json) · [Contributing](../CONTRIBUTING.md)

## Which evidence answers which question?

| Question | Evidence to check |
|---|---|
| Which record is this? | Store, section, ID, suffix, type, descriptors and length. [Profile format](FORMAT.md) |
| Does a spelling match? | Recompute the profile ID, then check the dictionary's schema and evidence. [Lookup code](../decoder/identifiers.py) |
| Where is it in the UI? | [Menu associations](../data/menu-profile-evidence.csv), [historical option registry](../decoder/option_registry.tsv) and [menu links](../decoder/menu_pages.tsv) |
| Can the editor change it? | [Standard rules](../reencode/STANDARD.md) and [experimental rules](../reencode/EXPERIMENTAL.md) |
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

Offline scans of the public dictionary and historical COD25 layouts found no new confirmed names for the 51 unresolved IDs. Pending menu rows also stay pending until a later capture records one isolated change. Do not treat a matching token, nearby record or menu caption as proof.

Use copied folders only. Leave the live players folder, the December 26 archive and any private checkout unchanged. Keep `hold_melee` protected. Keep S076 and S178 read-only.

1. Copy the players folder. Record the game build, input device and starting values for every linked signature.
2. Change one in-game control to one unproven choice. Leave every other setting alone.
3. Exit the game, copy the folder again, and decode both copies. Record the exact store, section, key, kind, descriptors and stored token or number.
4. Reverse the same control to the starting choice, exit, copy and decode again. The reversed copy must restore the original bytes for those signatures.
5. Repeat for each remaining choice. A paired write, a second changed record, or a value the game rewrites on exit stays pending.
6. Add a writer only after the isolated change, the reversal and the domain are all recorded. Partial lists stay shorter than the menu labels.

Collect these gaps with that protocol:

| Gap | Current evidence | What remains unproven |
|---|---|---|
| Ping Wheel Delay S093 / S196 | Short=`100`/`short`, Longest=`1000`/`longest` on the integer and string pair | Other delay choices and whether both records always move together |
| Custom Button Layout | `GpadCustomButtonsConfigEnabled`, `GpadCustomButtonsConfigBase` and opaque `GpadCustomButtonsConfig` stay read-only | Enable token, base preset and the opaque layout bytes |
| Gyro Behavior Weapon S141 | Weapon `C84F0EB4@0` `always_on` with camera `37E2A820@1` `ads_or_offhand` | Isolated weapon-versus-camera mapping |
| Keybinds Preset S031 | `C207E27F@1` is a keybind role and stays read-only | Stored preset codes and their menu labels |
| Menu Text Size S310 | `ECAD2BCF@0` `1`=Default, `1.4`=Largest | Intermediate Larger value |
| Subtitles DMZ | `F1E25BF9@0` `SubtitlesDMZ` stays read-only and unlinked | Menu placement and Boolean mapping |
| Voice Mute Strategy S276 | `5540EDDC` stayed `squad`; `VoiceMuteStrategy` wrote `mute_all_but_party` | Menu link; October shape lists VoiceMuteStrategy as hidden |
| Static Reflection / Water companions S244 / S249 | Water Caustics Low Quality with wetness false; four native Import slots exist | High Quality, All, and parent quality mappings. Share still omits the native companions |

## Historical notes

The following links pin the December 21 public tree. Counts and paths there describe that checkpoint. The [current generated reference](../data/README.md) takes precedence.

- [Progress and recovered families](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/PROGRESS.md)
- [BO7 source, COD Settings Changer, Atian tools and Warzone Settings Manager comparison](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/UPSTREAM-REFERENCES.md)
- [Dictionary scan results](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/REFERENCE-SCAN.md)
- [Earlier offline editor scope](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/blob/ce8f0f54d477b4d50b88572ae78a406514ecbbba/REENCODING.md)
