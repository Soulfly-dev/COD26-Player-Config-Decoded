# Help decode COD26

**One menu change can answer a question that hundreds of saved profiles can't.** If you can reproduce a setting, spot a mislabeled control or explain a file difference, you can help. No coding required.

[Report a finding](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/issues/new) · [Find an unknown ID](data/UNRESOLVED.md) · [Check current support](data/editor-coverage.csv) · [Make a code change](#make-a-code-change)

## Pick a setting

Check [open issues](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/issues) and the [current research list](docs/RESEARCH.md#collection-protocol-for-pending-mappings) first. These are good places to start if your build offers the choices.

| In the game | What would help |
|---|---|
| **Interface → Readability → Menu Text Size** | Try **Larger**, between Default and Largest. What value does `ECAD2BCF@0` store? Does the handheld copy `25FB84E2@0` follow? |
| **Controller or Keyboard & Mouse → Combat → Ping Wheel Delay** | Try controller **Short** or keyboard **Longest**, one device at a time. Record the number and the text token together. If you see Off, report what the game saves for it. |
| **Interface → Readability → Subtitles → DMZ** | Change only DMZ. Check `F1E25BF9@0`, the parent setting and the other modes. |
| **Keyboard & Mouse → Keybinds** | We have 157 action labels across 24 groups. The actual key assignments are still unknown. Follow the [single-binding experiment](docs/RESEARCH.md#individual-keyboard-bindings) and report which byte positions changed. |

A menu correction can be as simple as the build, input device, exact path and label. A cropped screenshot helps establish what the game shows. To connect the label to the file, take three snapshots.

## Capture one change and undo it

1. **Before.** Note the game build, input device, mode, menu path and selected choice. Close the game and copy the whole `players` folder to a private location outside this checkout.
2. **After.** Change one option through the in-game menu. Exit fully and save a second copy. Record any other options the game changed automatically.
3. **Reverted.** Put that option back through the same menu. Exit and save a third copy. Keep all three originals untouched.
4. **Compare.** Use the [reader](decoder/README.md#input-files) on single-account copies. Compare every affected record, including other scopes, devices and companion flags. Check whether the original bytes returned. Report unexpected rewrites too.

For example, these two records both belong to keyboard Ping Wheel Delay in section 1 of `g.cod26.1.0.b`. The editor's [Short choice](reencode/STANDARD.md#december-26-menu-captures) depends on **both**.

| Key and scope | Type | A | B | Short |
|---|---|---:|---:|---|
| `68573C1D@1` | Integer (`i32`) | 33351 | 58861 | `100` |
| `68573C1D@2` | String | 18516 | 43096 | `short` |

A single integer would miss half the change. Other settings work differently. Vehicle Field of View writes the string at `1ECE0A6C@1` and leaves the float at `1ECE0A6C@0` alone.

## Share your finding

[Open an issue](https://github.com/beachboy13-2009/COD26-Player-Config-Decoded/issues/new) with the setting name and device in the title. Copy what applies below. Leave unknowns blank.

```text
Game build / editor commit
Input device / game mode
Exact menu path
On screen, before → after → reverted
Steps to reproduce
Expected result / actual result after exit

For each affected record, if known
  File / section / ID@scope / type / A / B
  Stored value, before → after → reverted
  Other changes / did the original bytes return?

What I observed
What I think it means
Public source or cropped menu image, if available
```

**Keep player data private.** Post only the minimum non-identifying values needed. Remove player tags, account numbers, device names and personal paths from screenshots. Keep raw files, ZIPs, backups, opaque payloads, logs, executables and generated player exports out of issues, commits and pull requests.

## Make a code change

Fork the repository and keep each pull request focused on one finding or fix. Start with the smallest change your evidence supports.

| If you found… | Where to work | What to show |
|---|---|---|
| A field name | [Names](decoder/names.tsv) and [sources](decoder/sources.json) | Exact spelling, stable source, [ID check](docs/FORMAT.md#reproducing-the-name-check) and matching store, section, scope, type and descriptors. Keep inferred meanings separate. |
| A menu or display error | [Menu pages](decoder/menu_pages.tsv), [standard rows](reencode/standard.py), [additional rows](reencode/branches.py) or [display rules](reencode/menu/display.js) | Device, menu order, parent, label, units and affected records. Check the other input device. |
| A supported value | [Write rules](reencode/STANDARD.md), [catalog](reencode/catalog.py) and [staging](reencode/stage.py) | Accepted values, conversions, rejection cases and a round trip. A name match alone cannot establish a writer. |
| A recovery or sharing bug | [Transfer rules](reencode/presets.py), [local restrictions](reencode/specifics.py) and [live mode](reencode/live.py) | What transfers, what stays local, what the preview reports and what survives verification. |

Use small synthetic fixtures. Test changed descriptors, wrong scopes, missing companions and preservation of unrelated bytes. When a copy-only field gains a partial list of manual choices, test importing an older compatible value outside that list. Keep protected values such as `hold_melee` out of manual editing.

### Rebuild and test

Use Python 3.12 and Node.js. Run from the repository root. Edit source metadata and regenerate the public views. Leave the [historical archive](archive/) and its checksum intact.

```sh
python -B tools/rebuild.py --write
python -B tools/verify.py
git diff --stat

cd decoder
python -B -m unittest discover
cd ../reencode
python -B -m unittest discover
node test_menu_ui.cjs
node test_standard_ui.cjs
node test_filter_ui.cjs
node test_advanced_ui.cjs
node test_restore_backup_ui.cjs
cd ..
```

Private fixture tests skip in a public checkout. Leave `COD26_PACK` unset unless you have the exact multi-snapshot fixture. For optional integration tests, `COD26_INPUT_ZIP` accepts a private twelve-store copy. To check a build against the reference without printing player values, run `python -B tools/verify.py --input-zip INPUT.zip`.

### Before you submit

- [ ] Describe what changed, the evidence and anything still uncertain. Include test results and skips.
- [ ] For UI changes, edit a [copied ZIP](reencode/README.md#zip-mode), review the draft, undo a change and verify a generated trial.
- [ ] For folder operations, use a [copied players folder and separate app data](reencode/README.md#windows-live-mode). Check backup, rollback and unrelated files.
- [ ] Review the full diff for private data and unintended generated changes. Update the [project summary](README.md#how-much-is-decoded) if counts changed.

A verified file tells us what the editor wrote. If you also checked persistence in the game, report that result separately and identify any manual changes.
