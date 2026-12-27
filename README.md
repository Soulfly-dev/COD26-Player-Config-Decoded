# COD26 Player Config Decoded

**Your settings took hours to dial in. Sharing them takes one ZIP.**

This local PC editor reads and rebuilds the **text files and binary profiles** behind Call of Duty's settings menus. Save a setup you can come back to, explore hidden controls alongside familiar ones, and send a teammate your settings without handing over your player folder.

**[Download source ZIP](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/archive/refs/heads/main.zip)** · [Quick start](#get-started) · [Editor guide](reencode/README.md) · [Browse the decoded profile](decoded/g.cod26.1.0.b.txt) · [Help decode the rest](CONTRIBUTING.md)

![COD26 editor open to Graphics > View with hidden free camera controls, experimental sliders and the field details panel](docs/assets/editor-graphics-view.webp)

**1,191 stored values** in the reference configuration · **544** directly editable by default · **852** with experimental edits enabled

## Get started

Install **Python 3.12** and extract the whole repository ZIP outside the game folder. No extra Python packages are required. The editor runs locally in your browser. Keep the terminal open and the session address private.

### Open your current settings on Windows

1. Close Call of Duty and keep an independent copy of your `players` folder.
2. Double-click [COD26-Editor.bat](reencode/COD26-Editor.bat) inside the extracted `reencode` folder. The editor opens the most recently updated account. Check the player shown at the top.
3. Choose **Back up** and give this setup a name you'll recognize later.
4. Make an edit. Open **Review changes** to compare old and new values and undo anything you don't want.
5. Choose **Generate config**, then **Verify generated config**. Inspect `CHANGES.txt`. You can stop here with your original setup intact.

> [!IMPORTANT]
> **Swap replaces the entire selected `players` folder.** It checks for changes since launch and archives the previous folder. Read the [live mode and recovery guide](reencode/README.md#windows-live-mode) before confirming. Verification checks what was written. The game can still ignore or reset a value.

### Try it on a copy

From the extracted project root, run the following command and select a [single-account ZIP with the original game files](decoder/README.md#input-files). The file picker requires Tk.

```powershell
python -B reencode/open_menu.py
```

[ZIP mode](reencode/README.md#zip-mode) leaves your input untouched. The launcher shows the output folder when you start. Open `COD26-Menu-Reference.txt` there to see your setup in menu order. Each build gets its own `trial-*/staged.zip`, change plan and readback.

## Send a setup to a teammate

**On your PC**, choose **Share settings** in live mode. Review the ZIP before sending it. The only file inside is `cod26-settings.json`. It contains supported portable settings and leaves out account and device details, raw profiles, unknown records, keybind bytes and experimental-only values.

**Your teammate** opens **Import → Import settings** and selects the ZIP. They can preview the differences, choose which settings to bring over and see what the editor skipped.

**Download config** exports a whole configuration. Keep that ZIP private. On the reference layout, [343 assignments qualify for Share and 372 for Import](reencode/README.md#import-and-sharing).

## Recover your setup after a reset

| What you have | What to use |
|---|---|
| An eligible backup from this editor on the same PC | **Import → Restore backup** stages the complete backup after identity and integrity checks. Review it before **Swap**. |
| An older backup, another PC's setup or a copied folder | **Import → Import settings** previews compatible values and shows what will stay different. |
| Two snapshots and a few settings you want back | [Compare and recover individual values](reencode/README.md#other-workflows) from the command line. |

Windows backups live under `%LOCALAPPDATA%\COD26-Editor\archive` by default. Keep the [backup metadata and matching receipts](reencode/README.md#backups-and-rollback) in place. Moving or renaming an archive can make it ineligible for full restore.

## Go beyond the in-game menus

- **Build your own Quick Settings page.** Start with the game's PC favorites for your saved aiming device. Star settings from different tabs to put them on one flat page. Your editor picks stay local.
- **Explore hidden controls.** Turn on **Hidden settings** and open **Graphics → View**. Check out Free Camera Field of View, Horizontal Speed and separate mouse and controller smoothing controls.
- **Pin a test setup.** Use the flask to add a setting to **Experimental**. Track settings you're experimenting with in this panel for quick access. Your favorites and edit permissions stay the same.
- **Follow a setting into the file.** Search by name or field ID. Turn on **Developer details** to inspect the file, type, saved versions and evidence for a range. Filter **All records** to find values without a menu row.

The **Experimental edits** switch enables trial values after confirmation. Some [ranges](reencode/EXPERIMENTAL.md) come from older menus or related controls.

## How much is decoded?

**901 of 953 binary profile records have a matching name (94.54%).** The editor also reads 238 native text assignments. Here's how the combined 1,191 assignments break down.

| Standard access | Count | What you can do |
|---|---:|---|
| Direct | **544** | Enter a value or choose a supported option. |
| Copy only | **113** | Bring over an exact value from a compatible source. |
| Read only | **534** | Inspect the stored value and its evidence. |

Turning on **Experimental edits** adds **308** editable assignments and extra choices on **24** existing controls.

These counts vary by build and measure stored values. A single menu control can use several of them. Changing Ping Wheel Delay, for example, updates both a number and a matching text token. A field name alone can't tell us its gameplay effect or accepted range.

[Check access by setting](data/editor-coverage.csv) · [Look up field names](data/FIELD-NAMES.md) · [See the full breakdown](data/README.md) · [Read the latest changes](docs/CHANGES.md)

## Text editing, exports and developer tools

| Goal | Start here |
|---|---|
| Read your own setup as text | Run `python -B decoder/read_player.py INPUT.zip OUTPUT.txt` from the project root. Keep the [export](decoder/README.md) outside the repository and private. |
| Edit in a text editor, rebuild and verify | [Plain-text workflow](reencode/README.md#other-workflows) |
| Build a portable Windows ZIP with Python included | Run `python -B reencode/pack_portable.py --smoke` on Windows. See the [build instructions](reencode/README.md#other-workflows). |
| Build your own tools | [CSV field map](data/field-map.csv) · [JSON field map](data/field-map.json) · [Profile format](docs/FORMAT.md) · [Menu format](docs/MENU-FORMAT.md) |
| Explore the original research sample | Run `python -B tools/view_archive.py`. The [historical archive](archive/) contains decoded text under binary filenames. It cannot be loaded into the editor or installed in the game. |

## Help finish the map

There are **52 open records across 51 IDs**. You can also help with settings we already know by name. For example, we know how Menu Text Size stores **Default** and **Largest**. What does the game save for **Larger**?

[Pick a capture](CONTRIBUTING.md#pick-a-setting) · [Browse unresolved IDs](data/UNRESOLVED.md) · [Read the research notes](docs/RESEARCH.md) · [Contribute a fix](CONTRIBUTING.md#make-a-code-change)

*Independent community project.*
