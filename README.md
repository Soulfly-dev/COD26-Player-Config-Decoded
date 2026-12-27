# COD26 Player Config Decoded

Read Call of Duty COD26 player files, look up field IDs, and edit supported settings in a local browser. Work on a copied ZIP or use the Windows editor to back up and replace an installed configuration.

![COD26 editor showing free camera settings under Graphics > View with developer details and experimental controls enabled](docs/assets/editor-graphics-view.webp)

## Download the editor

The public download is the [repository ZIP](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/archive/refs/heads/main.zip). Extract it outside the game folder, or [clone this repository](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded). This project currently publishes the source tree on GitHub.

Windows live mode uses Python 3.12. After extracting, double-click [COD26-Editor.bat](reencode/COD26-Editor.bat) in the `reencode` folder, or run `python -B reencode/open_menu.py` to edit a copied ZIP. A portable Windows ZIP with a bundled Python runtime can be built locally with `python -B reencode/pack_portable.py --smoke`. That build stays outside Git. See the [editor guide](reencode/README.md) for ZIP mode, live mode and the optional portable build.

**[Open the editor guide](reencode/README.md)** · [Find a setting](data/FIELD-NAMES.md) · [Check edit access](data/editor-coverage.csv) · [Browse unresolved IDs](data/UNRESOLVED.md)

## Start here

Use Python 3.12 and run these commands from the extracted root. The editor uses the Python standard library.

| Goal | Command or file |
|---|---|
| Read the main profile layout | [g.cod26.1.0.b.txt](decoded/g.cod26.1.0.b.txt) |
| Read your own [twelve-store copy](decoder/README.md) | `python -B decoder/read_player.py INPUT.zip OUTPUT.txt` |
| Edit a copy without touching the installation | `python -B reencode/open_menu.py` |
| Start Windows live mode | Double-click [COD26-Editor.bat](reencode/COD26-Editor.bat) in the extracted `reencode` folder |
| Check this checkout | `python -B tools/verify.py` |

**Live mode can replace your entire players folder.** Close the game first. Keep an independent backup and confirm the account. **Generate config** stages a separate copy. **Swap** installs it. Read the [rehearsal and recovery steps](reencode/README.md#windows-live-mode) before using Swap.

## What has been decoded?

**901 of 953 binary profile records have a matching name (94.54%).** There are 52 open records across 51 IDs. A matching spelling helps identify a field. It cannot establish what the game does with that field.

The editor also reads 238 native text assignments. On the reference layout, **544** of the combined 1,191 assignments support direct editing, **113** support copying from a compatible donor and **534** are read-only under standard rules. Counts vary by build and file signatures.

**Experimental edits** adds 308 editable assignments, bringing the total to **852 of 1,191**. Another 24 standard controls gain extra choices. Trial-classified rows stay in their normal menu locations and appear with **Hidden settings**; the toggle only unlocks editing for values that are not writable under standard rules. The [trial guide](reencode/EXPERIMENTAL.md) explains the estimates and which values stay out of shared ZIPs.

The editor keeps **Developer details**, **Experimental edits** and **Hidden settings** in the side navigation. Filters sit in the search bar. Nested settings and captured advanced rows open from an Advanced bar on that page. Motion Sensor Function has its own Advanced page. Quick Settings shows the PC favorites list for the saved aiming input device.

**Experimental** is the panel for settings you save while you try them. Use the flask on a setting to add or remove it. The banner reads "Track settings you're experimenting with in this panel for quick access." Pins are saved in this app's data folder on this PC and never enter the player files. There is no fixed Experimental catalog. [Quick Settings](reencode/README.md) is a separate list with its own star. See the [Experimental panel](reencode/EXPERIMENTAL.md).

See the [generated breakdown](data/README.md) for counts by file, menu links and COD25 coverage. The [release notes](docs/CHANGES.md) explain corrections and moved paths.

## Project directory

| Folder | What to look for |
|---|---|
| [reencode](reencode/) | Browser editor, ZIP builds, Windows live mode, backups, import and sharing |
| [decoder](decoder/) | Twelve-store reader, field dictionary, evidence and menu definitions |
| [data](data/) | [CSV](data/field-map.csv) and [JSON](data/field-map.json) maps, editor access, source and menu indexes |
| [decoded](decoded/) | Four searchable profile layouts with type placeholders, plus favorites and presets |
| [docs](docs/) | [Profile format](docs/FORMAT.md), [menu format](docs/MENU-FORMAT.md) and [research methods](docs/RESEARCH.md) |
| [archive](archive/) | Original [sanitized ZIP](archive/player.26.zip), checksum and expanded historical snapshot |
| [tools](tools/) | Public reference builder, verifier, single-file reader and dictionary scanner |

The historical ZIP contains decoded COD26 text under binary filenames. **It cannot be loaded as an editor input or installed as a players folder.** To view the original public sample locally with current names, run `python -B tools/view_archive.py`.

## Contribute

See [CONTRIBUTING.md](CONTRIBUTING.md) for checks and evidence requirements. Reports about unknown IDs, menu labels and reversibility are welcome. Keep private profiles, account details and generated files off GitHub.

This is an independent community project. File verification checks the encoded result. The game may ignore, alter or reset settings.
