# December 26, 2026 · Editor layout

The editor now uses one page layout in every mode. **Developer details** adds record IDs, tags and All records without rearranging the page. Tags, experimental range notes and developer notes such as Unlinked stay on the same line as the setting name. Extra tags collapse to a count, and long notes truncate. Each setting is on its normal page or on that page's Advanced view. Advanced bars sit in the section their settings come from. Motion Sensor Function has its own Advanced page. Label-only headers are section headings. A setting with indented children carries the blue accent. Quick Settings shows the PC favorites list for the saved aiming input device and leaves out handheld copies the PC menu does not show. The three Custom Frame Rate Limit values stay indented under that setting on Display.

# December 26, 2026 · Expanded editor access

The [standard rules](../reencode/STANDARD.md) add nine editable records, paired delay tokens, more archived choices and the whole-GB download range. The [experimental guides](../reencode/EXPERIMENTAL.md) add 308 inputs beyond the standard 544, plus supplemental choices for 24 controls. Generate, Verify, selective recovery and Import account for the two matching delay tokens. The normal graphics menu exposes reflection and water components separately. Archive provenance requirements remain unchanged.

# December 26, 2026 · Pending delay captions

The editor now captions only proven delay values on pending rows. Keyboard Ping Wheel Delay shows Short for `100` and `short`. Controller Ping Wheel Delay shows Longest for `1000` and `longest`. Controller Double Tap Delay shows Short for `200`. Archived `250`, `default` and `350` stay plain. Coverage is unchanged: 901 of 953 named records, 533 direct, 119 copy-only and 539 read-only assignments. Dedicated melee stays read-only, and `hold_melee` stays protected.

# December 26, 2026 · Menu mappings, keybind files and restore backup

[Current coverage](../data/README.md) · [Editor guide](../reencode/README.md) · [Previous public tree](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/tree/4b728fd6347106d761b5225e0ad721af1e06c043)

This update adds proven December 26 menu mappings, preserves keybind files longer than nine bytes, and adds a verified Restore backup path for locally created archives. Selective Import remains available when full restore is not eligible.

| Measure | Previous public version | This update |
|---|---:|---:|
| COD26 records with matching names | 900 | 901 |
| Unresolved COD26 records | 53 | 52 |
| Distinct unresolved IDs | 52 | 51 |
| Directly editable assignments | 507 | 533 |
| Copy-only assignments | 139 | 119 |
| Read-only assignments under standard rules | 545 | 539 |

`3704E632` now matches `MountPullAwayDelayViewTypeGamepad`. Weapon Mount Exit uses the split movement and view records. Daily Download Limit accepts only the stored values `1024` and `65536`. Dedicated melee stays read-only, and `hold_melee` stays protected. Vehicle Field of View opens the editable `1ECE0A6C@1` string and leaves the sibling float unchanged.

New backups write `provenance.json` and an app-local detached receipt. Full restore requires that receipt, a matching live path, machine and Windows user, the current account, a compatible format and an integrity check. Copied archives, tampered metadata and December 26 backups that lack a receipt stay on Import settings. Share writes a sparse ZIP with only `cod26-settings.json`. On the synthetic reference layout, Import has 367 slots and Share qualifies 332 assignments.

# December 23, 2026 · Editor and reference update

[Current coverage](../data/README.md) · [Editor guide](../reencode/README.md) · [Previous public tree](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/tree/ce8f0f54d477b4d50b88572ae78a406514ecbbba)

The update adds Windows live mode, copied-ZIP editing, named backups, account selection, import previews, filtered sharing, review, verification and rollback. It also adds the full reader and separates the frozen sample from the current reference.

| Measure | Previous public version | This update |
|---|---:|---:|
| COD26 records with matching names | 875 | 900 |
| Unresolved COD26 records | 78 | 53 |
| Distinct unresolved IDs | 77 | 52 |
| COD25 matches across eight streams | 1,806 | 1,884 |
| Directly editable assignments | 452 | 507 |
| Copy-only assignments | 164 | 139 |
| Read-only assignments under standard rules | 575 | 545 |

The 25 additional COD26 spellings include slide and dive hold-time options, active roll, wingsuit and gas mask variants, loading screen controls and previously unnamed flags. For example, `9222ED32` matches `hasEnrolledInAimAssistExperiment` in a historical accessor. The name alone establishes neither current enrollment nor any effect on matchmaking. Evidence keys are in [names.tsv](../decoder/names.tsv). The parallel [source directory](../decoder/sources.json) links to the references.

## Migrating links and scripts

| Previous location | Current location |
|---|---|
| `player.26.zip`, `SHA256SUMS`, `player.26/` | [archive/](../archive/) |
| Root CSVs, `field-map.json`, name and unresolved lists | [data/](../data/) |
| Root Python scripts | [tools/](../tools/) |
| `FORMAT.md`, `MENU-FORMAT.md` | [docs/](./) |
| `REENCODING.md` | [Editor guide](../reencode/README.md) |
| Progress notes, machine handoff and source scans | [Research and history](RESEARCH.md) |
| `decoded/*.b.txt` | Same paths, with type placeholders. Use [view_archive.py](../tools/view_archive.py) for a local sample with values. |

The new field map preserves archive line numbers. Historical `source_comment` text stays with the original archive instead of appearing as current evidence. The access CSV now includes read-only assignments, both descriptors, experimental guidance and menu row IDs. Filter the `mode` column when migrating scripts. Opaque payload types now include their byte length.
