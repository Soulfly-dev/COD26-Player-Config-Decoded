"use strict";
// Presentation only. The setting and pending change keep their exact stored units.
const Display = (() => {
  const booleans = new Map();
  function pair(ids, off, on) {
    for (const n of ids.split(" ")) booleans.set("S" + n, [off,on]);
  }
  // Explicit polarity only. Registry caption order alone doesn't establish it.
  pair("006 025 122 125 126 127", "Standard", "Inverted");
  // These named mouse fields represent inversion, like their primary on-foot counterpart.
  for (const rid of ["O047","S025-ground","S025-air"]) booleans.set(rid,["Standard","Inverted"]);
  // The UI has named choices, but their stored Boolean polarity has not yet been isolated.
  for (const rid of ["O059","O060","S255-worlddof","S255-weapondof","S266-profile"]) booleans.set(rid,["false","true"]);
  pair("015 095", "Keyboard & Mouse", "Controller");
  pair("032", "Operating System", "Game");
  pair("047 053 162", "Toggle", "Hold");
  pair("056", "Independent", "Shared");
  pair("190", "Independent", "Paired");
  pair("057", "Standard", "Inverted");
  pair("062", "Dedicated Keybind", "Sprint / Tactical Sprint / Focus");
  pair("070 172", "Behind Vehicle", "Free Look");
  pair("071 173", "Melee / Finishing Move / Body Shield", "ADS");
  pair("072 084 085 086 094 174 193 198", "Hold", "Toggle");
  pair("183", "Press", "Hold");
  pair("059 167", "Trigger", "Free");
  pair("182", "Toggle", "Hold");
  pair("185", "Hold", "Toggle");
  pair("195", "Directional Buttons", "Stick");
  pair("206", "Unlimited", "Custom");
  pair("251", "Independent", "Affected");
  pair("260", "1st Person ADS", "3rd Person ADS");
  pair("280", "Open Mic", "Push to Talk");
  pair("075", "Press", "Hold");
  booleans.set("O077", ["Hold","Toggle"]);
  const hundreds = new Set("007 010 014 105 108 109 110 111 112 113 212 222 225 268 269 270 271 272 273 274 285 293 309 312".split(" "));
  // Only values the game is known to write. Keys are stored values, labels are MW4 captions.
  const camera = {"1":"Default (100%)", "0.75":"Moderate (75%)", "0.5":"Low (50%)", "0.25":"Minimal (25%)"};
  const toggle = {"0":"Off", "1":"On"};
  const boost = {"1":"1x","2":"2x","3":"3x","4":"4x"};
  const listed = {"S274-boost":boost,"S285-boost":boost,S258:camera, S259:camera, S078:{"0":"Toggle","1":"Hold"}, S332:toggle, S349:toggle,
    S266:{"0":"Windows Default","2":"Stereo","4":"4 Channels","6":"5.1 Surround","8":"7.1 Surround","16":"16 Channels"},
    S327:{"0":"Fade after 10 seconds","1":"Never Disappear"},
    S238:{"1024":"1.0 GB","65536":"64.0 GB"}};
  // In-game slider limits inside the wider stored range, in displayed units.
  const limits = {S225:[50,100], S217:[50,200], S002:[0,500], "S002-mouse":[0,500]};
  const tokens = {
    S033:{none:"Off", sprint:"On", super_sprint:"Tactical Sprint Assist"},
    S041:{extra_tight:"Tight", loose:"Loose"},
    S045:{toggle:"Toggle", goto:"Go To"},
    S046:{toggle:"Toggle",goto:"Go To"},
    S049:{disabled:"Off", safe_jump:"Free Fall"},
    S055:{jump:"On"},
    S058:{single_tap_sprint:"Single Tap Sprint", single_tap_run:"Single Tap Run"},
    S068:{always:"Always Enabled", hold:"Hold"},
    S073:{ads_melee:"ADS + Melee", disabled:"Off"},
    S074:{disabled:"On Toggle","upon death":"On Respawn"},
    S079:{ads_melee:"ADS + Melee", mount_binding:"Weapon Mount (Toggle)"},
    S087:{double_tap:"Double Tap", single_tap:"Single Tap"},
    S096:{buttons_default:"Default", buttons_nomad_lefty_alt:"Nomad/Charlie L3F7Y"},
    S001:{off:"Off", instant:"Instant", medium:"Short Delay"},
    S187:{off:"Off", instant:"Instant", medium:"Short Delay"},
    S097:{thumbstick_default:"Default", thumbstick_southpaw:"Southpaw", thumbstick_legacy:"Legacy",
      thumbstick_legacysouthpaw:"Legacy Southpaw", thumbstick_southpaw_ns:"Southpaw No Swap",
      thumbstick_legacysouthpaw_ns:"Legacy Southpaw No Swap"},
    S130:{standard:"Standard", dynamic:"Dynamic"},
    S141:{disabled:"Off", ads_or_offhand:"Camera ADS/Equipment"},
    S151:{extra_tight:"Tight", loose:"Loose"},
    S155:{slide_tap:"Tap to Slide", hold_sprint_to_dive:"Hybrid"},
    S156:{medium:"Medium", long:"Long"},
    S163:{none:"Off", single_tap:"Single Tap"},
    S165:{jump:"On", none:"Off"},
    S166:{single_tap_sprint:"Single Tap Sprint", double_tap:"Double Tap"},
    S175:{disabled:"Toggle", "upon death":"On Respawn"},
    S176:{ads_dpad_down:"ADS + DOWN BUTTON", double_ads:"Double Tap ADS"},
    S177:{ads_melee:"ADS + Melee", ads:"ADS"},
    S191:{none:"Off", instance:"Instant"},
    S230:{"Low Quality":"Low", "Medium Quality":"Normal", "High Quality":"High"},
    S249:{Off:"Off", "Low Quality":"Water Caustics"},
    S254:{wide:"Wide", narrow:"Narrow"},
    S263:{off:"1st Person", infill_only:"3rd Person (Infill Only)",on:"3rd Person"},
    S264:{"":"Home Theater", headphones_rex:"Headphones"},
    S316:{style:"Square", none:"Round"}, "S316-mp":{style:"Square", none:"Round"},
    S317:{none:"On", rotation_disabled:"Off"},
    S325:{full:"Full Name", abbreviated:"Abbreviated"},
    S339:{small:"Default", large:"Larger"},
    O073:{medium:"Medium", short:"Short"},
  };
  for (const [from,to] of [["S033","S143"],["S049","S160"]]) tokens[to] = tokens[from];
  // Split Weapon Mount Exit records and the weapon gyro row are not the S001/S187/S141 links.
  const fields = {
    "28B0BF82":{off:"Off", instant:"Instant", medium:"Short Delay"},
    "3704E632":{off:"Off", instant:"Instant", medium:"Short Delay"},
  };
  const named = {
    VoiceMuteStrategy:{unmute:"Unmute",mute_all_but_party:"Mute All but Party"},
    GyroBehaviorWeapon:{disabled:"Off", always_on:"Weapon On"},
    MountPullAwayDelayMovementTypeGamepad:fields["28B0BF82"],
    MountPullAwayDelayViewTypeGamepad:fields["3704E632"],
  };
  const roles = {
    header:["Opens in game","This group opens in the game."],
    action:["In-game tool","A live tool in the game. It saves no setting by itself."],
    preset:["Preset","Applies several other settings at once. Change those settings instead."],
    account:["Account","Saved on your Activision account, not on this PC."],
    keybind:["Keybind","Set on the keybinds page in the game. The editor keeps keybinds unchanged."],
    device:["This PC","Choose the device in the game. The editor never writes device names."],
    pending:["Pending","Not editable yet. The stored values for this option are still being confirmed."],
    offmenu:["Not in game menu","Not shown in the Modern Warfare 4 menu."],
  };
  const terms = {
    disabled:"Off", enabled:"On", "Enabled + boost":"On + Boost", "BT709_sRGB":"2.2 (sRGB)",
    buttons_default:"Default",thumbstick_default:"Default", immediately:"Instant",
    ads_melee:"ADS + Melee",ads_dpad_down:"ADS + Down Button",single_tap_sprint:"Single Tap Sprint",
    slide_tap:"Tap to Slide", dive_tap:"Tap to Dive",reload_tap:"Tap to Reload",contextual_tap:"Prioritize Interact",
    helmet:"Helmet Camera",DLSS:"NVIDIA DLSS",min:"Minimum", full:"Full",off:"Off",on:"On",
    tap_all:"Apply All", tap_single:"Apply One", breath:"Sprint / Tactical Sprint / Focus", carousel:"Weapon Cycle",
    "Text chat completly enabled":"Enabled"
  };
  function readable(text) {
    return text.replace(/^QUALITY_|^\d+_/,"").replace(/_/g," ").replace(/([a-z])([A-Z])/g,"$1 $2")
      .replace(/\b[A-Z]{4,}\b/g, w => /^(HDR|DLSS|SMAA|VRS|NVIDIA|RGB|VRAM|KBM|HUD|WARZONE|HDMI|SSAA|HBAO|FXAA)$/.test(w) ? w : w.toLowerCase())
      .replace(/\b\w/g, c => c.toUpperCase()).replace(/\b(Ads|Fov|Kbm|Hud|Fps|Gpu|Cpu|Rgb|Hdr|Dlc|Vram|Ptt)\b/g, s => s.toUpperCase());
  }
  const scale = (p,c) => c.kind === "f32" && (p.rid === "O196" ||
    p.rid.startsWith("S") && hundreds.has(p.rid.slice(1))) ? 100 : 1;
  const number = n => String(+Number(n).toPrecision(10));
  function format(p,c,v) {
    if (c.trial?.choices?.includes(v)) {
      const candidates = {S055:{none:"Off"},S310:{"1.2":"Larger"},S308:{"2":"Largest"},
        S292:{"2":"Largest"},S311:{"0":"Default","1":"Larger","2":"Largest"},
        S346:{"0":"Automatic","1":"Controller","2":"Keyboard & Mouse"},
        S197:{"1000":"Longest"},S092:{"200":"Short","350":"Moderate","1000":"Longest"}};
      if (Object.hasOwn(candidates[p.rid] || {},v)) return candidates[p.rid][v];
    }
    const field = (c.key || "").split("@")[0];
    if (Object.hasOwn(fields[field] || {},v)) return fields[field][v];
    if (Object.hasOwn(named[c.name] || {},v)) return named[c.name][v];
    if (Object.hasOwn(tokens[p.rid] || {},v)) return tokens[p.rid][v];
    if (Object.hasOwn(listed[p.rid] || {},v)) return listed[p.rid][v];
    if (v === "") return "Enter a value";
    if (c.kind === "bool") return (booleans.get(p.rid) || ["Off","On"])[Number(v === "true")];
    if (c.kind === "word32" && /color/i.test(c.name)) return c.trial ? "0x" + Number(v).toString(16).padStart(6,"0").toUpperCase() : "Custom";
    if (c.kind.startsWith("opaque")) return "Custom";
    if (c.kind === "text") {
      if (["RefreshRate","Resolution"].includes(c.name) && /^[0-9 xX.]+$/.test(v)) return v;
      if (p.extra) return "Current selection";
      if (p.rid !== "S264" || !/^[a-zA-Z0-9_ -]{1,45}$/.test(v)) return v ? "Current device" : "Default";
    }
    if (["f32","i32","u8","word32"].includes(c.kind) && Number.isFinite(Number(v))) {
      if (["S003","S054"].includes(p.rid)) return ({"0.3":"Slow","0.49":"Moderate","0.7":"Fast"})[v] || v;
      if (p.rid === "S031" && v === "0") return "Default";
      if (p.rid === "S238") return (Number(v)/1024).toFixed(1) + " GB";
      if (["S292","S308"].includes(p.rid)) return ({"0":"Default","1":"Larger"})[v] || number(v);
      if (p.rid === "S310") return ({"1":"Default","1.4":"Largest"})[number(v)] || number(v);
      if ((p.rid === "S197" && v === "350") || (["S093","S196"].includes(p.rid) && v === "250")) return "Moderate";
      if (p.rid === "S197" && v === "200") return "Short";
      if (p.rid === "S093" && v === "100") return "Short";
      if (p.rid === "S196" && v === "100") return "Short";
      if (p.rid === "S196" && v === "1000") return "Longest";
      return number(Number(v)*scale(p,c));
    }
    if (p.rid === "S093" && v === "short") return "Short";
    if (p.rid === "S196" && v === "longest") return "Longest";
    if (p.rid === "S210" && v === "full") return "Native";
    if (["S033","S143","S037","S147","S163","S191"].includes(p.rid) && v === "none") return "Off";
    if (["S048","S157"].includes(p.rid)) return ({auto:"On",manual:"Off"})[v] || readable(v);
    if (["S037","S147"].includes(p.rid) && v === "all") return "On";
    if (Object.hasOwn(terms,v)) return terms[v];
    return readable(String(v));
  }
  const parts = {EnableGamepadHandheld:"Handheld", FocusedModeOpacity:"Opacity", FocusedMode:"Mode",
    HDRMinLum:"Minimum Luminance", HDRMaxLum:"Maximum Luminance", HDRGamma:"Brightness",
    HUDHorizBound:"Horizontal", HUDVertBound:"Vertical", MinimapStyle:"Multiplayer & Zombies", MinimapStyleBR:"Warzone",
    VoiceInputDevice:"Default device", SoundInputDevice:"Selected device"};
  function variant(page,id,controls) {
    const c = controls[id];
    if (page.rid === "S254") return c.kind === "string" ? "Field of view" : "Stored scale";
    if (c.name === "MountPullAwayDelayMovementTypeGamepad") return "Movement";
    if (c.name === "MountPullAwayDelayViewTypeGamepad") return "View";
    if (c.name === "DxrMode") return c.key.endsWith("@0") ? "Mode" : "Quality";
    if (Object.hasOwn(parts,c.name)) return parts[c.name];
    const store = c.file.includes(".pm.") ? "Alternate" : c.file.startsWith("s.") ? "System" : "Primary";
    const same = page.ids.filter(s => controls[s].file === c.file);
    return same.length > 1 ? (store === "Primary" ? "Option" : store) + " " + (1 + same.indexOf(id)) : store;
  }
  const choices = p => listed[p.rid];
  const bounds = p => limits[p.rid];
  // Developer details. One layout for every row type; a field that does not apply always reads NONE.
  const NONE = "n/a";
  const accessNames = {EDIT:"Editable", "COPY ONLY":"Copy only", "READ ONLY":"Read only"};
  const confidenceNames = {verified:"Verified", high:"High", native:"Native name", candidate:"Candidate",
    unidentified:"Unidentified"};
  const domainSources = {native:"Game text file", registry_bool:"Game menu declaration", observed:"Saved game values",
    paired:"Saved game values", peer:"Related setting", type:"Stored type", trial:"Offline trial"};
  const trialSources = {"Inferred range":"Older menu declaration", "Estimated range":"Older sliders or related settings",
    "Raw only":""};
  const fmt = n => String(Number(n.toPrecision(8)));
  function rangeText(t) {
    if (t.choices) return t.choices.join(" / ");
    if (!t.bounds) return "";
    const [low,high,step] = t.bounds;
    return fmt(low) + " – " + fmt(high) + " · step " + fmt(step);
  }
  const rangeSource = t => trialSources[t.basis] ?? t.basis;
  const stored = v => v === "" ? "(empty)" : v;
  function developerFields({c, draft, links, store, tags}) {
    const t = c?.trial, joined = parts => parts.filter(Boolean).join(" · ");
    const listed = c?.domain?.startsWith("one of ") ? c.domain.slice(7).split(", ").map(stored).join(" / ") :
      c?.domain?.replace(" to "," – ");
    const range = !c ? "" : c.kind === "bool" && (c.domain || t) ? "false / true" :
      joined([listed, t && (t.supplement ? "Experimental: " : "") + rangeText(t)]);
    return [
      ["Menu ID", links.join(", ")],
      ["Store", c && store + " · " + c.file],
      ["Section", c?.section],
      ["Key", c?.key],
      ["Scope", c && "@" + c.key.split("@")[1]],
      ["Type", c?.kind],
      ["A / B", c && c.a + " / " + c.b],
      ["Saved value", c && stored(c.current)],
      ["Draft value", c && draft != null && stored(draft)],
      ["Range", range],
      ["Range source", range && joined([c.domain && (domainSources[c.basis] || c.basis), t && rangeSource(t)])],
      ["Field name", c?.name],
      ["Confidence", c && (confidenceNames[c.confidence] || c.confidence)],
      ["Tags", tags.join(", ")],
      ["Standard access", c && (accessNames[c.access] || c.access)],
      ["Experimental", c && (!t ? "Not eligible" : t.supplement ? "Eligible, extra choices only" : "Eligible")]
    ].map(([name,v]) => [name, v ? String(v) : NONE]);
  }
  return {booleans, scale, format, number, variant, readable, choices, bounds, roles, NONE, confidenceNames, fmt,
    rangeText, rangeSource, developerFields};
})();
if (typeof module !== "undefined") module.exports = Display;
