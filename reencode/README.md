# COD26 settings editor

[Project home](../README.md) · [Access by setting](../data/editor-coverage.csv) · [Experimental panel](EXPERIMENTAL.md) · [Menu mapping](STANDARD.md)

The editor runs a local web server on a random loopback port. Keep the terminal open and the printed address private. Use Python 3.12 with the standard library. Run the examples below **from this directory** with the adjacent `decoder` directory in place.

**Choose your setup.** Open a copied ZIP to experiment offline, or use [Windows live mode](#windows-live-mode) to load your current settings. **Swap** automatically archives the entire selected `players` folder before replacing it.

## ZIP mode

Pick a ZIP with `python -B open_menu.py` (requires Tk), or use PowerShell to choose the output location.

```powershell
$zip = Read-Host 'Full path to a copied twelve-store ZIP'
$out = Join-Path $env:LOCALAPPDATA ('COD26-Menu-' + [guid]::NewGuid().ToString('N'))
python -B menu_editor.py $zip $out
```

Use a [single-account copy](../decoder/README.md#input-files) with the original binary stores. The public research ZIP contains decoded text in their place. ZIP mode writes a fresh workspace and leaves the input ZIP alone. Add `--donor OTHER.zip` for compatible copied profile values, or `--no-browser` to open the printed address yourself.

1. Search for a setting or browse its category. The button at the end of the search bar opens filters for category, input device, status, and evidence and risk. Filters cover every page. Candidate, Unidentified, Risky and Inferred range also search hidden settings and records with no menu row, and show how many settings match. Choices in one group widen the results and groups narrow each other. **Developer details** adds store, section, type, confidence and record filters. **Saved version** selects one stored variant. Most variants write independently. The two Ping Wheel Delay controls each update a matching delay token automatically.
2. **Hidden settings** adds entries to the categories, including trial-classified rows in their mapped sections. **Developer details** shows record IDs, [tags](STANDARD.md#labels-and-badges) on rows, access filters and the All records view. Its details panel and the review window list the same fields in the same order for every setting, with `n/a` where a field does not apply. Use the star to add a setting to Quick Settings or remove it. Use the flask to save a setting on the [Experimental panel](EXPERIMENTAL.md). **Experimental edits** enables trial writes after confirmation. The details panel names the extra dropdown choices. Turning the switch off offers to discard trial changes and keeps ordinary drafts. All three toggles stay visible in the side navigation on every page. Visibility alone grants no write access.
3. Open **Review changes**, check the destination and undo any unwanted edits. Choose **Generate config** to build and verify the copy. Each offline build creates a new `trial-*` folder under the output path printed at launch.
4. Find the result in `trial-*/staged.zip`. The same folder holds `plan.json` and `readback/`. The session and readback each have a menu-ordered `COD26-Menu-Reference.txt`.

To replay a saved ZIP trial, use its original input, the **trial directory**, and the same donor options used at build time.

```powershell
$trial = Join-Path $out (Read-Host 'Trial folder name')
python -B menu_editor.py $zip $trial --verify
```

## Windows live mode

Open **COD26-Editor.exe** in the extracted Windows download. It starts **pythonw** with no command window and opens the browser to a private local URL, also written to `editor-url.txt` in the app data folder. From the source checkout, use **reencode/COD26-Editor.bat** or run `python -B menu_editor.py` from this directory if you want a visible console. Live mode checks for Call of Duty before loading your settings. If the game is running, exit normally and click **Retry**. The editor opens your most recently active account by default. Check the name at the top before editing. **Reload** or restart after in-game changes so live mode reads your players folder again. Switching accounts discards your draft after confirmation.

If the editor finds an incomplete COD26 player profile, it lists the missing required filenames rather than treating the folder as absent. For a missing `colorpreset.cod26.2.cdb`, try saving a custom color preset in the game’s color customization settings, exit normally, and click **Retry**. The editor still requires all original stores; do not copy a file from another account or create an empty replacement.

To rehearse the complete workflow on a **copy**, point `--players` at the copied directory containing `s.1.0.cod26.txt`. Use an independent app data directory. Optional `--account` takes the numeric account folder name.

```powershell
$copy = Read-Host 'Path to your separate copy of players'
$work = Join-Path $env:LOCALAPPDATA ('COD26-Rehearsal-' + [guid]::NewGuid().ToString('N'))
python -B menu_editor.py --players $copy --data $work
```

1. Open **Review changes**, undo any unwanted changes, then choose **Generate config**. Verification runs in place. It checks the active folder and its snapshot, reads all 12 proposed stores in memory and checks that only the requested values and linked records changed. This step creates no trial, change log or archive.
2. **Config ready** shows the verified changes. **Share config** opens over this panel. Optionally name the ZIP and choose **Download ZIP**. The Share window closes when the download starts. **Back to settings** keeps your edits. Generating a new preview or reloading the account replaces the previous preview.
3. **Swap** builds a private trial, verifies its files, checks the game is closed and confirms your active files have not changed. It checks the replacement against the verified preview, archives the original players folder, installs the new one and checks every file. Keep the editor running until the swap finishes.
4. After a successful swap, **Open folder** opens the active players folder. The previous setup and `CHANGES.txt` are in the archive. **Back to settings** loads the installed setup. **Close app** stops the server.

### Backups and rollback

Each automatic archive contains the setup you were using **before** the swap. Look for **Before swap** under **Import → Restoring a personal config?** and use the date and account to identify it. The archive's `CHANGES.txt` shows what you changed. Named backups are separate and can capture a setup without a swap.

The default Windows app data folder is `%LOCALAPPDATA%\COD26-Editor`. An explicit `--data` overrides it.

| Location | Contents |
|---|---|
| `sessions/<session>/trial-*/` | Private trial for Swap or Restore, including the players tree, plan, staged ZIP, readback and change report |
| `archive/<entry>/players/` | Named backup or the full tree from before a swap |
| `archive/<entry>/provenance.json` | Local note written with a backup. Restore does not require it. Do not share it. |
| `backup-receipts/<digest>.json` | App-local note for that archive. Restore does not require it. |
| `state.json` | State used to recognize previous snapshots and swaps |
| `pins.json` | Settings saved on the Experimental panel, by account |
| `editor-url.txt` | Current local browser URL for this editor session |
| `stars.json` | Quick Settings stars and editor-only removals from the star, by account |

To undo a successful swap, use **Import → Restoring a personal config?** for any backup in this editor's archive. Review the restored build before confirming **Swap**. For settings that came from somewhere else, use [Import](#import-and-sharing).

If installation fails after moving the original, the editor attempts to restore it. If that fails, follow the reported archive path. For manual recovery, close the game and editor, move the current `players` folder aside if present, and copy the chosen archive's **players** folder back to its original location. Check its contents before launching. Keep the archive until you confirm recovery.

## Import and sharing

**Import** offers **Importing shared settings?** and **Restoring a personal config?**. Shared import scans **Downloads** for compatible Share settings ZIPs (or you can choose a ZIP), and automatically ignores user and machine specific settings. Restore lists backups from this editor's archive only. Additional exclusions may be selected. The [local rules](specifics.tsv) keep device, player and game-specific information separate. Vendor-specific settings also depend on the destination GPU. The preview identifies skipped settings and reports remaining differences by full signature and reason without showing the donor's private values. A supported aim-assist import can carry the associated change flag. After a waiting donor is promoted onto a partial write list, Import can still restore an archived token outside that list as the exact record. Manual edits stay on the proven list. Backup and folder imports use 372 slots on the reference layout, including four independent reflection and water assignments.

**Restore** stages any players folder already in this editor's archive, with no exempt settings. It does not check machine, Windows user, provenance or integrity. Shared files, external ZIPs and folders you choose yourself stay on Import. Preview and staging leave the live folder unchanged. Installation still requires a separate Swap confirmation and the existing rollback path. The current player account folder must be present in the archive. Other account folders already on this PC stay as they are.

**Share settings** writes only `cod26-settings.json` in a `cod26-settings-v2` ZIP. Share checks the saved setup or the selected draft and previews the actual count. Risky and unidentified records stay private automatically. On Import, you can leave out the same settings categories as the side navigation — for example Graphics Display, Audio Voice Chat, Interface Gameplay HUD, and Keyboard & Mouse Mouse. The reference layout supports up to 868 assignments across 520 standard edits, 308 additional experimental controls and 40 additional copied choices. Each value must pass a compatible writer. Risky, unidentified and local records, raw files, opaque data, keybinds and presets stay out.

Both players should update. Earlier v1 ZIPs still import, but re-export from the original setup to include additional settings. Import validates each value against the recipient's record and lists omissions. Experimental edits and copied choices require opt-in. Bulk selections leave conflicting drafts alone. Only accept copied choices from a trusted source.

## Other workflows

- **Plain text** — Run `python -B player_text.py init INPUT.zip WORK`, edit the generated views within their permitted domains, then use `python -B player_text.py build WORK TRIAL` and `python -B player_text.py verify WORK TRIAL`. Use fresh paths outside the repo. This workflow has no Swap step.
- **Selective recovery** — `recover.py` compares directly editable values across snapshots. `transfer.py` handles eligible copy-only values. Run either with `--help` to see the supported operations.
- **Portable Windows build** — See [Build the Windows download](#build-the-windows-download).

Verification establishes what the tools wrote. Check the game separately for acceptance, persistence and effects. Changing the file can still lead to a reset.

### Build the Windows download

Use Windows x64, Python 3.12 and the .NET Framework 4.x C# compiler. Close the game before running the startup test.

1. Use the original desktop icon at `tools/windows/COD26-Editor.ico`. To import it from the maintainer’s COD26 shortcut once, run `..\tools\windows\Import-DesktopIcon.ps1` in PowerShell from this directory. Use `-Shortcut` for a specific shortcut or `-Icon` for the original ICO. Only the ICO belongs in source control.
2. Run `python -B pack_portable.py --smoke`. The builder compiles [the launcher](../tools/windows/Launcher.cs) with the icon, verifies the pinned Python runtime and packages the editor. The test extracts the actual ZIP, starts the EXE with a synthetic players folder, checks the loaded account and shuts down. A failed check leaves the previous ZIP intact.
3. Review `%LOCALAPPDATA%\COD26-Research\dist\COD26-Editor-preview.zip`. Its top level contains **COD26-Editor.exe** and **app**. This local preview is unsigned. Keep the ZIP, EXE, shortcut and local data out of Git.

#### Signed Windows release

Build the launcher with its final icon before signing. Use a fresh path outside the checkout for each build.

```powershell
$exe = Join-Path $env:TEMP ([guid]::NewGuid().ToString() + '.exe')
python -B pack_portable.py --launcher-only $exe
```

Sign and timestamp that EXE using your approved public-trust code-signing provider, such as [Microsoft Artifact Signing](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/code-signing-for-smart-app-control). Keep credentials outside this project. With the Windows SDK's [SignTool](https://learn.microsoft.com/en-us/windows/win32/seccrypto/signtool) on PATH, package the signed output.

```powershell
python -B pack_portable.py --signed-launcher $exe
```

This checks the launcher's Authenticode signature and timestamp, preserves the signed bytes and runs the extraction test. It does not sign the runtime or guarantee a Windows reputation verdict. Test the downloaded ZIP on a clean Windows system with Smart App Control enabled. If Windows identifies a blocked component, verify its origin and signature before release.

Once approved, attach `%LOCALAPPDATA%\COD26-Research\dist\COD26-Editor.zip` to the latest GitHub Release. Keep the asset name unchanged. Verify the public download before switching the main download link to it.

### Current controller navigation and Quick Settings

The standard editor view follows the observed controller tab order for aiming,
movement, combat and motion-sensor controls. Weapon Mount Exit (Movement)
and (View) are separate controls targeting their existing exact signatures.
Developer details adds detail to these pages and never rearranges them.
Unmapped game options and inferred values remain subject to the existing access rules.

When a recognized, checksum-valid COD26 favorites container is present, Quick
Settings displays the PC favorites list for the saved aiming input device,
grouped by settings category, including handheld favorites when the game saved
them. The older shortcuts are a fallback when no favorite resolves. Unresolved
tokens are counted rather than guessed. Reading favorites changes
neither their stored IDs nor their order in the configuration. The editor does
not write the favorites container.

The star on a setting adds it to Quick Settings or removes it. Favorites saved
in the game still fill the page, and starred settings follow them in each
category. Added stars and in-session removals are saved in the app's data
folder. Each live retrieve drops removals for settings the game still
favorites, so Quick Settings matches the favorites file again. Stars and
removals never change the in-game favorites container.

The Mouse page groups look inversion by context, includes the existing native
per-zoom multipliers and mouse-calibration controls, and keeps the remainder
under Hidden settings. The older registry's ADS sensitivity type and keyboard
3rd-person ADS correction Boolean values are displayed explicitly as stored
values until the menu-choice polarity has been isolated. Existing ranges and
writer rules are unchanged. The Keybinds page reports whether the known
nine-byte header and additional opaque bytes are present; it does not infer
individual bindings or their count.

The keyboard Movement and Combat pages now distinguish basic, advanced and
vehicle/overlay controls. The historical Weapon Mount Exit shortcut targets
controller records, so its two shortcuts are labeled as Controller Movement
and View. The keyboard's single visible option remains pending until its own
scope pair is isolated; controller values must not be used as substitutes.

Graphics follows the observed Display, Quality and View sections. The Quality
page groups post-processing effects and the existing resolution scaling and
DLSS controls; device-specific frame-generation controls are shown separately.
Display monitor and adapter remain read-only, masked device fields. Menu rows
without a confirmed association remain visible as pending or in-game actions.
The World/Weapon Depth of Field Disable flags show stored Boolean values, not
unverified in-game toggle polarities. None of these presentation changes add
writer rules or change portable import slots.

Audio now separates Audio and Voice Chat, and Interface separates Global,
Readability and Gameplay HUD. Existing voice-volume and microphone-volume
normalized values are shown in percentage units; the open-mic threshold
retains its stored amplitude because its game-slider conversion is unverified.
Hardware and account values retain their existing protection. Exact subtitle
mirrors appear on Readability rather than twice in the standard view.

Gameplay HUD distinguishes Warzone and Multiplayer/Zombies minimap shapes,
exposes the historical callout/update records in separate groups, and keeps
unverified aggregate presets and game-only controls visibly pending. Account &
Network includes in-game account and agreement navigation as informational
rows. Cloud synchronization is always read-only; the editor never changes
it. Developer details lists every record selector under All records.

The Keybinds page includes an action catalog from the current PC menu capture
(157 actions across 24 action groups), with separate primary and secondary
columns, contextual navigation and a section jump list. Repeated action names
are kept distinct by context (on foot, ground vehicle, air vehicle, and others).
Both binding columns say Unknown: they are not decoded and should not be
interpreted as unbound or default keys. The catalog adds no record selectors,
write rules, import slots or inferred binding values. The existing Keybinds
Preset and System Key Behavior rows retain their canonical selectors.
The current Mouse layout also exposes the native Use System Mouse Cursor and
Constrain Mouse to Game Window controls via exact system-record signatures.

Each setting is either on its normal page or on that page's Advanced view, never
both. Motion Sensor Function Advanced Settings on Controller Aiming has its own
bar and page. Advanced holds the settings nested under another setting, the sections of
an advanced page, and the rows the captured layout places behind an advanced
row. Wording such as "Advanced" in a label does not decide it. When the parent
is on the normal page, Advanced shows its name as a plain heading above the
indented children. One bar opens the view, so the game's own "Advanced
Settings" link rows appear only in search. The three Custom Frame Rate Limit
values stay indented under that setting on Display.

Green marks the selected row. Blue marks a setting that has other settings
indented under it. No other row has an accent. A header with no control of its
own is a section heading, and replaces the section title when it comes first.

Search and filters still find child settings, and a navigation shortcut to a
child opens its page. Historical child rows without a reachable parent remain visible.
