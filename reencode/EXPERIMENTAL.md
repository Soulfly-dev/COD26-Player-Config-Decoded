# Experimental

**Experimental** is the editor panel for settings you save while you try them. Open **Experimental** in the side navigation. The banner reads **Track settings you're experimenting with in this panel for quick access.**

Use the flask on a setting to add it to this panel or remove it. The list is whatever you have saved. There is no fixed number of Experimental settings. Pins are saved in `pins.json` in this app's data folder for the current account, or in the offline workspace folder. They survive a relaunch, stay in the app and stay out of the player files.

Quick Settings is a separate favorites list. It starts from the favorites saved in the game. The star adds a setting to Quick Settings or removes it. The flask adds a setting to Experimental. The two never affect each other. An empty Experimental panel shows **No Experimental settings yet. Use the flask on a setting to add it here.**

Pinning a setting does not change its write access. Direct, copy-only and read-only rules still apply. The panel does not list every setting that needs a trial write. **Hidden settings** shows those in their normal categories, and the **Experimental edits** toggle in the side navigation only unlocks editing them. See the [editor guide](README.md) and [standard rules](STANDARD.md).

## Trial write guides

The checkbox affects 332 main-profile signatures. It adds inputs on 235 read-only and 73 copy-only records, plus extra choices on 24 standard controls. A standard selection still takes the normal path when the checkbox is on. Switching it off identifies drafts that require trial permission. Share includes supported experimental values. Importing them requires explicit selection. A backup retains the original files.

| Storage | Trial rules | How to interpret them |
|---|---:|---|
| Boolean | 153 | Stored true or false. A switch may be one part of a combined menu setting |
| Float | 72 | Includes the six motion and flick sliders, camera limits, touch and HUD controls |
| Integer | 38 | Fixed candidate indices or captured values from related controls |
| String | 50 | Listed tokens only. Peer tokens and spellings inferred from menu labels can be wrong |
| Packed color | 20 | Integer 0 through 16777215. The hex display shows the stored number. Channel order is unverified |

[experimental.tsv](experimental.tsv) pins each record by key, type and descriptors within main section 1. A supplement adds choices to a partial writer. An options row lists candidate tokens separated by vertical bars. Range and color rows specify a minimum, maximum and slider increment. Older camera guides retain their own rules. No arbitrary strings, protected melee edits, opaque bindings, layout bytes or device identifiers are accepted.

The six motion guides are horizontal and vertical sensitivity (0–40), steadying threshold (0–180), initial scale (0–1), flick threshold (0.1–0.95) and flick time (0.1–5). Historical menus and related fields inform these estimates. They do not prove current endpoints or precision. Game Chat Voice still lacks a confirmed link. Its separately named Voice Mute Strategy control is available for an isolated trial.

Turn on **Experimental edits** and confirm. Use **Hidden settings** for additional rows. Dropdowns then include the trial options, and the details panel names them. Enter numeric values in stored units. Review changes and check the generated copy before any swap. A changed descriptor, scope, tag or width can disqualify a field. Ping Wheel Delay now uses the [paired standard rules](STANDARD.md).

## How to read the guides

The November 2025 and October 2026 option registries agree on all 19 primary camera sliders and the Weapon FOV declaration. The abbreviated numeric keys are interpreted as endpoints. The step is explicit. The editor uses the following **inferred offline limits** for 22 fields, including three paired fields. A number box can take intermediate values within these limits. The slider step describes the historical menu.

| Family | Historical display | Stored range | Stored slider step |
|---|---:|---:|---:|
| Aerial transition minimum and maximum | 0.05–2 | 0.05–2 | 0.05 |
| Aerial and freecam horizontal and vertical movement smoothing | 1–10 | 0.1–1 | 0.005 |
| Aerial rotation | 10–30 | 0.5–1.5 | 0.0025 |
| Aerial speeds and freecam horizontal speed | 10–100 | 0.1–1 | 0.01 |
| Freecam vertical speed | 10–100 | 0.1–1 | 0.005 |
| BR horizontal speed | 10–200 | 0.1–2 | 0.01 |
| BR vertical speed | 10–200 | 0.1–2 | 0.005 |
| Freecam and orbital mouse and gamepad rotation smoothing | 1–10 | 0.5–5 | 0.025 |
| Freecam default field of view | 60–120 | 60–120 | 1 |
| Freecam fast and slow factors | Same as stored | 1.1–2.5 and 0.1–0.9 | 0.1 |
| BR fast and slow factors | Same as stored | 1.1–10 and 0.05–0.95 | 0.1 and 0.05 |

Five historical actions each write two fields. The pairs are freecam mouse/gamepad sensitivity, orbital mouse/gamepad sensitivity, freecam mouse/gamepad rotation smoothing, orbital mouse/gamepad rotation smoothing and the two aerial transition durations. Each editor action targets one record. To mimic a paired write, explicitly select both values. The tool does not enforce cross-field dependencies.

**Discrete controls**  
 WeaponFOVScale uses the inferred steps −10, 0 and 10. WalkMoveScale uses the historical values 0.3, 0.49 and 0.7. BO7 explicitly compares the first two and the same option token in the older SAT table supplies all three. ThirdPersonADSCorrectionLockOnGpad is a Boolean. No gameplay or label ordering is implied.

**Eleven advisory sliders**  
 These estimates guide the slider. Their endpoints do not restrict the number box.

- Freecam sensitivity displays stored × 400 and orbital displays stored × 300. Older IW9 data suggests menu ranges of 0.1–2 and 0.1–2.5 respectively, in steps of 0.1. Each covers mouse and gamepad separately. BO7 supplies the conversions. Its registry lacks matching endpoint declarations for these two actions.
- Vertical touch sensitivity uses a tentative 0.1–1 guide, step 0.001, from older mobile settings.
- Horizontal and vertical custom sensitivity plus four touch multipliers borrow 0.1–4 in steps of 0.05 from related stick and ADS controls. The descriptors differ. There is no demonstrated link to active controller aiming.

**Six number boxes without sliders**
Horizontal touch sensitivity, aerial yaw, camera smoothing, orbital base distance, vertical offset and player movement smoothing lack reliable paired bounds. Camera_smooth_factor and Aerialcam_yaw remain candidate spellings. Signed trials are allowed for yaw, vertical offset and Weapon FOV. Other numbers must be nonnegative.

## Evidence and limits

- [BO7 conversions](https://github.com/ate47/bo7-source/blob/41dc0230522e3a7c0fab3d9d8b68f923e4287907/src-2025-11-10/luafile/ui/utils/optionsdata.dec.lua#L776-L786) and [camera actions](https://github.com/ate47/bo7-source/blob/41dc0230522e3a7c0fab3d9d8b68f923e4287907/src-2025-11-10/luafile/ui/utils/optionsdata.dec.lua#L5671-L5742). Match option tokens to [the checked-in projection](../decoder/option_registry.tsv) and [both source registries](../decoder/sources.json). For factors with no matching conversion we assume identity.
- [Weapon FOV](https://github.com/ate47/bo7-source/blob/41dc0230522e3a7c0fab3d9d8b68f923e4287907/src-2025-11-10/luafile/ui/utils/optionsdata.dec.lua#L5000-L5002), [walk comparison](https://github.com/ate47/bo7-source/blob/41dc0230522e3a7c0fab3d9d8b68f923e4287907/src-2025-11-10/luafile/ui/utils/optionsdata.dec.lua#L5613-L5637) and [older walk table](https://github.com/ProjectHiNAtyu/CoDs_Lua_Dump_IW8Plus/blob/cbb7ce5491742290524684f11cc0bd6edd8b9f6d/Sourcecode/SAT_S6_Last/hash_5631130965d2b5cf.lua#L4890-L4907).
- [Legacy camera declarations](https://github.com/ProjectHiNAtyu/CoDs_Lua_Dump_IW8Plus/blob/cbb7ce5491742290524684f11cc0bd6edd8b9f6d/Sourcecode/IW9_Latest/ui/playerSettingsEditor/OptionsDataGenerated.dec.lua#L17281-L17368) and [touch declarations](https://github.com/ProjectHiNAtyu/CoDs_Lua_Dump_IW8Plus/blob/cbb7ce5491742290524684f11cc0bd6edd8b9f6d/Sourcecode/IW9_Latest/ui/playerSettingsEditor/OptionsDataGenerated.dec.lua#L13501-L13530). Several decimal literals in these decompilations appear to have swapped 32-bit halves. Interpreting a binary64 value after exchanging the two halves recovers 0.1, 2.5 and 0.001 for the affected bounds and steps. The same operation independently reproduces all three known walk values in BO7. This is an inference specific to anomalous literals. The horizontal touch maximum remains unclear.

A trial write is checked against the [trial signature list](experimental.tsv) again on the server. Exact donor selections keep the donor route. A record may appear in only one operation per trial. The audit records the basis of those trial changes. Byte equality, reverse reconstruction and replay verify the copied files. Game acceptance, persistence and effects require independent observations. Keep private ZIPs, reports and screenshots out of Git.
