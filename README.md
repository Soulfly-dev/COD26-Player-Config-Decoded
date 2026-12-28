# COD26 Player Config Decoded

**Recovery and sharing at the click of a button.**

You know your sensitivity by heart. Could you recite every zoom multiplier, stick deadzone and slide delay? If Call of Duty resets your settings overnight, bring back a saved setup without guessing your way through every menu.

The **COD26 Settings Editor** reads and rebuilds the text files and binary profiles behind Call of Duty's PC menus. Turn on **Hidden settings** to explore hundreds of extra values alongside the controls you already know. Fine-tune the details that give you your competitive edge, then share your setup with friends in minutes.

**[Download the Settings Editor](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/releases/latest/download/COD26-Editor.zip)** · [Source code ZIP](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/archive/refs/heads/main.zip) · [Quick start](#get-started) · [Editor guide](reencode/README.md) · [Browse the decoded profile](decoded/g.cod26.1.0.b.txt) · [Help decode the rest](CONTRIBUTING.md)

![COD26 editor open to Graphics > View with hidden free camera controls, experimental sliders and the field details panel](docs/assets/editor-graphics-view.webp)

**1,191 stored values** in the reference configuration · **544** directly editable by default · **852** with experimental edits enabled

## Get started

**Windows:** download **COD26-Editor.zip**, choose **Extract All**, then double-click **COD26-Editor.exe**. Python is bundled in the `app` folder and the editor opens in your browser with no command window. If the browser does not open or an old tab still loads, use the session URL in `%LOCALAPPDATA%\COD26-Editor\editor-url.txt`. **Developers:** use the [source code ZIP](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/archive/refs/heads/main.zip), install **Python 3.12**, and run [COD26-Editor.bat](reencode/COD26-Editor.bat) from `reencode/` if you want a visible console for logs. The local session address is private; use **Close app** in the page to stop the editor. After changing settings in-game, use **Reload** or restart the editor so live mode reads your players folder again.

### Open your current settings on Windows

1. **Launch the editor.** Double-click **COD26-Editor.exe** at the top of the extracted download (or [COD26-Editor.bat](reencode/COD26-Editor.bat) from a source checkout). If Call of Duty is running, the editor prompts you to exit the game and click **Retry** before it loads your settings.
2. **Check your account.** The editor opens your most recently active account. You can switch players before editing.
3. **Dial in your setup.** Browse the menus or search for a setting. Open **Review changes** to compare old and new values and undo individual edits.
4. **Verify the draft.** Choose **Generate config** in Review changes. The editor checks all 12 stores in memory and opens **Config ready**. Choose **Share config** there to export the verified settings without installing them.
5. **Go live.** Click [**Swap**](reencode/README.md#windows-live-mode) to build and install the verified config. **Open folder** on the success screen opens your active players folder.

> [!IMPORTANT]
> **Swap automatically backs up your entire `players` folder.** The editor checks that Call of Duty is closed and your files haven't changed, archives your current setup, then installs the new folder and verifies every file. [Find your previous setup](#recover-your-setup-after-a-reset) if you want to roll back.

### Try it on a copy

To edit a copy, run this command from the extracted project root and choose a [single-account ZIP with the original game files](decoder/README.md#input-files). The file picker requires Tk.

```powershell
python -B reencode/open_menu.py
```

[ZIP mode](reencode/README.md#zip-mode) leaves the original ZIP untouched. Open `COD26-Menu-Reference.txt` in the output folder to see your settings in menu order. Each build gets its own `trial-*/staged.zip`, change plan and readback.

## Send a setup to a teammate

**One ZIP. Your teammate picks what to keep.**

1. In live mode, choose **Share settings** from the sidebar or **Share config** from Config ready. Both use the same privacy filters.
2. Optionally name the file, choose **Download ZIP** and send the settings ZIP. Both players need the updated editor. Re-export older setups to include the additional values.
3. Your teammate opens **Import → Importing shared settings?**, selects a ZIP from Downloads or uses **Choose ZIP…**, then reviews the differences. Checked changes enter the draft immediately. Select the experimental and copied-choice checkboxes to include those changes. Resolve any draft conflicts individually.

Keep private copies from ZIP mode or Restore on your own computer. Both Share actions send [up to 868 supported settings](reencode/README.md#import-and-sharing) on the reference layout, including hidden controls. Risky, unidentified and local records, raw profiles and unsupported values stay out.

## Recover your setup after a reset

Look for **Before swap** in your backup list. Each automatic archive holds the setup you were using immediately before that swap. Use the date and account to find the one you want.

| What you want back | What to do |
|---|---|
| Your whole setup | Open **Import → Restoring a personal config?** and select a local archive containing the current account. Review the restored build and confirm **Swap**. |
| Just a few settings | Open **Import → Importing shared settings?** and choose a settings ZIP or a zipped players folder. Uncheck any changes you want to leave out. |
| The differences between two snapshots | [Compare and recover individual values](reencode/README.md#other-workflows) from the command line. |

Windows stores backups under `%LOCALAPPDATA%\COD26-Editor\archive` by default. In a swap archive, open `CHANGES.txt` to see what changed. Keep the [archive folder](reencode/README.md#backups-and-rollback) private. Restore trusts its contents without checking the original machine, user or receipt.

## Go beyond the in-game menus

- **Explore hidden controls.** Turn on **Hidden settings** to reveal **554 additional stored values** across the reference menus with experimental edits off. Head to **Graphics → View** for Free Camera Field of View, Horizontal Speed and separate mouse and controller smoothing controls.
- **Put your favorites on one page.** Quick Settings starts with your in-game PC favorites for the saved aiming device (including handheld favorites when the game saved them). Star settings from any tab to keep them together. Each live retrieve re-syncs with the favorites file; earlier editor-only star removals for settings still favorited in-game do not carry over. Your added stars stay local in `%LOCALAPPDATA%\COD26-Editor\stars.json`.
- **Pin settings to Experimental.** Track settings you're experimenting with in this panel for quick access. Use the flask to add or remove a setting without changing your favorites.
- **See what a setting actually saves.** Turn on **Developer details** to inspect the file, field ID, type, saved versions and range evidence. Search **All records** for values without a menu row.

**Experimental edits** unlocks trial values after confirmation. Some [ranges](reencode/EXPERIMENTAL.md) come from older menus or related controls. Verification checks the files you built. The game may still ignore or reset a value.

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
