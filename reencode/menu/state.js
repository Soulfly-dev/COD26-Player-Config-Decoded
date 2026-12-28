"use strict";
// Pure menu logic shared by the UI and the optional Node tests.
const MenuState = (() => {
  function blocked(page) {
    return ["candidate", "shared", "none"].includes(page.evidence);
  }
  function request(controls, changes, enabled = false) {
    const edits = {}, copies = [], experimental = {}, choices = {}, companions = {};
    for (const [id, value] of changes) {
      const c = controls[id];
      if (c?.access === "EDIT" && c.incoming?.record && value === c.incoming.value) {
        // An exact saved choice can also appear in the supplemental trial list.
        choices[id] = c.incoming.record;
      } else if (c?.trial?.supplement && c.trial.choices.includes(value)) {
        if (!enabled) throw Error("Enable experimental edits for this choice.");
        experimental[id] = value;
      } else if (c?.access === "EDIT") {
        edits[id] = value;
        // An imported companion flag travels only while the setting keeps the imported value.
        if (c.companion && value === c.companion.value) Object.assign(companions, c.companion.flags);
      } else if (c?.access === "COPY ONLY" && c.incoming && value === c.incoming.value) choices[id] = c.incoming.record;
      else if (c?.access === "COPY ONLY" && c.donor !== null && value === c.donor) copies.push(id);
      else if (enabled && c?.trial) experimental[id] = value;
      else throw Error("Unsupported change. Review the selected record.");
    }
    const result = {edits, copies};
    if (Object.keys(choices).length) result.choices = choices;
    if (Object.keys(experimental).length) result.experimental = experimental;
    if (Object.keys(companions).length) result.companions = companions;
    return result;
  }
  function pageMatchesQuery(page, query, controls) {
    if (page.label.toLowerCase().includes(query)) return true;
    if (page.parent && page.parent.toLowerCase().includes(query)) return true;
    const crumb = [page.tab, page.subtab, page.section, page.parent].filter(Boolean).join(" ").toLowerCase();
    if (crumb.includes(query)) return true;
    for (const id of page.ids || []) {
      if (id.toLowerCase().includes(query)) return true;
      for (const part of id.split("/")) if (part.toLowerCase().includes(query)) return true;
      const c = controls?.[id];
      if (c?.name && c.name.toLowerCase().includes(query)) return true;
      if (c?.key && String(c.key).toLowerCase().includes(query)) return true;
    }
    return false;
  }
  function rawMatchesQuery(entry, query) {
    return entry.terms.includes(query) || entry.ids[0].toLowerCase().includes(query);
  }
  function search(query, pages, raw, controls) {
    const seen = new Set(), matched = new Set();
    const results = pages.filter(p => {
      if (!pageMatchesQuery(p, query, controls)) return false;
      const key = [p.label, p.evidence, ...p.ids].join("|");
      if (!p.ids.length) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      if (!blocked(p)) for (const id of p.ids) matched.add(id);
      return true;
    });
    return results.concat(raw.filter(p => !matched.has(p.ids[0]) && rawMatchesQuery(p, query)));
  }
  // The one tag vocabulary. Rows, details, filters and docs take their label, meaning and color from here.
  const TAGS = {
    candidate: {label: "Candidate", color: "#c39bff", meaning: "The name is a likely match that is not confirmed."},
    unidentified: {label: "Unidentified", color: "#ff9bd6", meaning: "No known name matches this record."},
    risky: {label: "Risky", color: "#ff7070",
      meaning: "Tied to this PC or account. Held back when importing from another PC or player."},
    inferred: {label: "Inferred range", color: "#7ab4ff",
      meaning: "The limits come from older menus or related settings. The game may use different ones."},
    experimental: {label: "Experimental", color: "#efc27a",
      meaning: "Some or all values need Experimental edits. The game may reject them."},
    copy: {label: "Copy only", color: "#5fd6e6", meaning: "Takes a matching saved value. It has no free input."},
    readonly: {label: "Read only", color: "#c8d2db", meaning: "No reviewed rule allows a standard edit."},
    pending: {label: "Pending", color: "#ff8f45", meaning: "More evidence is needed before every choice can be edited."},
    hidden: {label: "Hidden", color: "#8b9bb0", meaning: "Listed in its category only when Hidden settings is on."}
  };
  const TAG_FILTERS = ["candidate", "unidentified", "risky", "inferred"];
  // Both guides set enforced limits that the game has not confirmed.
  const INFERRED_RANGES = ["Inferred range", "Estimated range"];
  function tagsOf(page, c, controls) {
    const on = {
      candidate: c?.confidence === "candidate", unidentified: c?.confidence === "unidentified", risky: !!c?.risky,
      inferred: INFERRED_RANGES.includes(c?.trial?.basis), experimental: !!c?.trial,
      copy: c?.access === "COPY ONLY", readonly: c?.access === "READ ONLY",
      pending: page?.role === "pending", hidden: !!page && rowIsHidden(page, controls)
    };
    return Object.keys(TAGS).filter(name => on[name]);
  }
  function createFilters() { return {sets: {}}; }
  function cloneFilters(filters) {
    return {sets: Object.fromEntries(Object.entries(filters.sets || {}).map(([k, v]) => [k, [...v]]))};
  }
  function toggleFilter(filters, group, value) {
    const next = cloneFilters(filters);
    const pick = new Set(next.sets[group] || []);
    if (pick.has(value)) pick.delete(value); else pick.add(value);
    if (pick.size) next.sets[group] = [...pick]; else delete next.sets[group];
    return next;
  }
  // A category and its own pages never sit side by side: the page narrows the category.
  function toggleCategory(filters, value) {
    const next = cloneFilters(filters), [tab, sub] = value.split("|");
    const inTab = v => v === tab || v.startsWith(tab + "|");
    let list = next.sets.category || [];
    if (!sub) list = list.some(inTab) ? list.filter(v => !inTab(v)) : [...list, tab];
    else if (list.includes(value)) {
      list = list.filter(v => v !== value);
      if (!list.some(inTab)) list.push(tab);
    } else list = [...list.filter(v => v !== tab), value];
    if (list.length) next.sets.category = list; else delete next.sets.category;
    return next;
  }
  const TECHNICAL_FILTERS = ["store", "scope", "type", "confidence", "access", "record", "descriptor"];
  function dropTechnicalFilters(filters) {
    const next = cloneFilters(filters);
    for (const group of TECHNICAL_FILTERS) delete next.sets[group];
    return next;
  }
  function clearFilters() { return createFilters(); }
  function activeFilterCount(filters) {
    return Object.values(filters.sets || {}).reduce((n, values) => n + values.length, 0);
  }
  const FILTER_LABELS = {
    category: "Category", device: "Input device", status: "Show only", tag: "Evidence and risk",
    store: "Store", scope: "Section", type: "Type", confidence: "Confidence",
    record: "Record ID", descriptor: "Key or descriptor", access: "Links and donors"
  };
  const STATUS_LABELS = {
    modified: "Modified", favorite: "Favorites", editable: "Editable", readonly: TAGS.readonly.label, copy: TAGS.copy.label,
    experimental: TAGS.experimental.label, hidden: TAGS.hidden.label, pending: TAGS.pending.label, pinned: "In Quick Settings",
    donor: "Donor available", unresolved: "Unresolved"
  };
  const DEVICE_LABELS = {keyboard: "Keyboard & mouse", controller: "Controller"};
  function filterChipLabel(group, value) {
    if (group === "status") return STATUS_LABELS[value] || value;
    if (group === "tag") return TAGS[value]?.label || value;
    if (group === "device") return DEVICE_LABELS[value] || value;
    if (group === "category") return value.replace("|", " · ");
    if (group === "access") return STATUS_LABELS[value] || value;
    return (FILTER_LABELS[group] || group) + ": " + value;
  }
  function shortStore(file) {
    return ({"g.cod26.1.0.b": "Main", "g.cod26.pm.1.0.b": "PM", "g.cod26.1.0.l.b": "Local",
      "g.cod26.pm.1.0.l.b": "PM local", "g.cod26.1.0.txt": "Account", "g.cod26.1.0.l.txt": "Local text",
      "g.cod26.pm.1.0.l.txt": "PM local text", "s.1.0.cod26.txt": "System"})[file] || file;
  }
  function searchContext({developer, expanded, experimentalEnabled, favorites, quickIds, changes}) {
    const favoriteIds = new Set(), pinnedIds = new Set(quickIds);
    for (const list of (favorites || []).filter(list => list.occupied)) {
      for (const id of list.ids) {
        favoriteIds.add(id);
        if (!quickIds) pinnedIds.add(id);
      }
    }
    return {developer, expanded, experimentalEnabled: !!experimentalEnabled,
      favoriteIds, pinnedIds, modifiedIds: new Set(changes ? [...changes.keys()] : [])};
  }
  function rowIsHidden(page, controls) {
    return page.role === "offmenu" || !!page.extra && !listedByDefault(page, controls);
  }
  // These filters are about settings a category page may leave out, so they always search every page.
  function coversHidden(filters) {
    return !!filters.sets.tag?.length || !!filters.sets.status?.includes("hidden");
  }
  function statusMatches(value, page, id, controls, ctx) {
    const c = id ? controls[id] : null, locked = blocked(page);
    switch (value) {
      case "editable":
        return !!c && !locked && c.access === "EDIT" && !c.trial;
      case "experimental":
        return !!c?.trial;
      case "copy":
        return !!c && !locked && c.access === "COPY ONLY";
      case "readonly":
        return !!c && !locked && c.access === "READ ONLY";
      case "hidden":
        return rowIsHidden(page, controls);
      case "pending":
        return page.role === "pending";
      case "modified":
        return !!id && ctx.modifiedIds.has(id);
      case "favorite":
        return !!id && ctx.favoriteIds.has(id);
      case "pinned":
        return !!id && ctx.pinnedIds.has(id) && page.tab === "Quick Settings";
      case "donor":
        return !!c && c.donor != null;
      case "unresolved":
        return locked || !c || ["candidate", "unidentified"].includes(c.confidence);
      default:
        return false;
    }
  }
  function matchesFilters(page, id, controls, ctx, filters) {
    const groups = Object.entries(filters.sets || {});
    if (!groups.length) return true;
    const c = id ? controls[id] : null;
    for (const [group, values] of groups) {
      if (!values.length) continue;
      const hit = values.some(value => {
        if (group === "category") {
          const [tab, sub] = value.split("|");
          return sub ? page.tab === tab && page.subtab === sub : page.tab === tab;
        }
        if (group === "device") {
          return value === "keyboard" ? page.tab === "Keyboard & Mouse" :
            value === "controller" ? page.tab === "Controller" : false;
        }
        if (group === "status") return statusMatches(value, page, id, controls, ctx);
        if (group === "tag") return tagsOf(page, c, controls).includes(value);
        if (group === "store") return c && shortStore(c.file) === value;
        if (group === "scope") return c && String(c.section) === value;
        if (group === "type") return c && c.kind === value;
        if (group === "confidence") return c && c.confidence === value;
        if (group === "record") return id && id.toLowerCase() === value.toLowerCase();
        if (group === "descriptor") {
          if (!c) return false;
          const key = String(c.key).toLowerCase(), a = String(c.a), b = String(c.b);
          const token = value.toLowerCase();
          return key === token || key.includes(token) || a === value || b === value ||
            ("A " + a + " / B " + b).toLowerCase().includes(token);
        }
        if (group === "access") return statusMatches(value, page, id, controls, ctx);
        return false;
      });
      if (!hit) return false;
    }
    return true;
  }
  function rowIdentity(page, id, controls) {
    const c = id ? controls[id] : null;
    return [page.rid, page.tab, page.evidence, id || "",
      c ? [c.file, c.section, c.key, c.a, c.b, c.kind].join("|") : ""].join("\0");
  }
  function dedupeRows(rows, controls) {
    const seen = new Set(), out = [];
    for (const row of rows) {
      const key = rowIdentity(row.page, row.id, controls);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(row);
    }
    return out;
  }
  // Tags describe stored settings, so a tag filter lists each one once, on its most usable row.
  function oneRowPerSetting(rows) {
    const rank = p => blocked(p) ? 3 : p.evidence === "raw" ? 2 : p.tab === "Quick Settings" ? 1 : 0, best = new Map();
    for (const row of rows) if (!best.has(row.id) || rank(row.page) < rank(best.get(row.id).page)) best.set(row.id, row);
    return rows.filter(row => best.get(row.id) === row);
  }
  function composeRows({query, filters, sourcePages, searchPages, raw, controls, ctx, pickId}) {
    const tagged = !!filters.sets.tag?.length;
    const idsOf = page => page.ids.length ? (ctx.developer || tagged ? page.ids : [pickId(page)]) : [null];
    let source = query ? searchPages : sourcePages;
    if (query || activeFilterCount(filters)) {
      // Match before search drops duplicates, so a Quick Settings copy never hides or replaces the home row.
      source = source.filter(page => (!query || pageMatchesQuery(page, query, controls)) &&
        idsOf(page).some(id => matchesFilters(page, id, controls, ctx, filters)));
      const homes = new Set(source.filter(p => p.tab !== "Quick Settings" && !blocked(p)).flatMap(p => p.ids));
      source = source.filter(p => p.tab !== "Quick Settings" || !p.ids.length || !p.ids.every(id => homes.has(id)));
    }
    const pool = query ? search(query, source, raw, controls) : source;
    const rows = [];
    for (const page of pool) {
      for (const id of idsOf(page)) {
        if (!matchesFilters(page, id, controls, ctx, filters)) continue;
        rows.push({page, id});
      }
    }
    return tagged ? oneRowPerSetting(rows) : dedupeRows(rows, controls);
  }
  function categoryOptions(pages) {
    const tabs = new Set(), pairs = new Set();
    for (const p of pages) {
      tabs.add(p.tab);
      if (p.subtab) pairs.add(p.tab + "|" + p.subtab);
    }
    return [...tabs].sort().map(tab => ({group: "category", value: tab, label: tab}))
      .concat([...pairs].sort().map(v => ({group: "category", value: v, label: v.replace("|", " · ")})));
  }
  function devFilterOptions(controls) {
    const store = new Set(), scope = new Set(), type = new Set(), confidence = new Set();
    for (const c of Object.values(controls || {})) {
      store.add(shortStore(c.file));
      scope.add(String(c.section));
      type.add(c.kind);
      confidence.add(c.confidence);
    }
    const mk = (group, value) => ({group, value, label: value});
    return [...store].sort().map(v => mk("store", v))
      .concat([...scope].sort((a, b) => Number(a) - Number(b)).map(v => mk("scope", v)))
      .concat([...type].sort().map(v => mk("type", v)))
      .concat([...confidence].sort().map(v => mk("confidence", v)));
  }
  function normalFilterOptions(pages) {
    const status = Object.entries(STATUS_LABELS)
      .filter(([id]) => !["donor", "unresolved"].includes(id))
      .map(([value, label]) => ({group: "status", value, label}));
    const device = Object.entries(DEVICE_LABELS).map(([value, label]) => ({group: "device", value, label}));
    const tags = TAG_FILTERS.map(value => ({group: "tag", value, ...TAGS[value]}));
    return categoryOptions(pages).concat(device, status, tags);
  }
  function developerFilterOptions(pages, controls) {
    const access = [{group: "access", value: "donor", label: STATUS_LABELS.donor},
      {group: "access", value: "unresolved", label: STATUS_LABELS.unresolved}];
    return normalFilterOptions(pages).concat(devFilterOptions(controls), access);
  }
  const mouseNames = {
    MouseGroundVehicleInvertPitch:["S025-ground","Look Inversion (Ground Vehicles)"],
    MouseFlyingVehicleInvertPitch:["S025-air","Look Inversion (Air Vehicles)"],
    ADSLowZoomSensitivity:["S028-low","ADS Sens. Multiplier (Low Zoom)"],
    ADS2xZoomSensitivity:["S028-2x","ADS Sens. Multiplier (2x-3x Zoom)"],
    ADS4xZoomSensitivity:["S028-4x","ADS Sens. Multiplier (4x-5x Zoom)"],
    ADS6xZoomSensitivity:["S028-6x","ADS Sens. Multiplier (6x-7x Zoom)"],
    ADS8xZoomSensitivity:["S028-8x","ADS Sens. Multiplier (8x-9x Zoom)"],
    ADSHighZoomSensitivity:["S028-high","ADS Sens. Multiplier (High Zoom)"],
    ADSTimingSensitivity:["S028-timing","ADS Sensitivity Transition Timing"],
    MouseMonitorDistanceCoeff:["S028-distance","Monitor Distance Coefficient"],
    MouseAcceleration:["S028-accel","Mouse Acceleration"],
    MouseFilter:["S028-filter","Mouse Filtering"],
    MouseSmoothing:["S028-smoothing","Mouse Smoothing"]
  };
  const graphicsNames = {
    DisplayMode:["S199-mode","Display Mode"], Monitor:["S199-monitor","Display Monitor"],
    GPUName:["S199-adapter","Display Adapter"], RefreshRate:["S199-refresh","Screen Refresh Rate"],
    Resolution:["S199-resolution","Display Resolution"], AspectRatio:["S199-aspect","Aspect Ratio"],
    SustainabilityReduceQualityIdle:["S212-idle","Reduce Quality When Inactive"],
    DLSSFrameGeneration:["S216-dlssfg","NVIDIA DLSS Frame Generation"],
    FSRFrameInterpolation:["S216-fsrfg","AMD FSR Frame Interpolation"],
    IntelXeFG:["S216-xefg","Intel Xe Frame Generation"],
    ShadowFilteringQuality:["S240-filter","Shadow Filtering Quality"], TerrainQuality:["S245-terrain","Terrain Quality"],
    DLSSModelUI:["S221-model","NVIDIA DLSS Model"],
    DofWorldDisable:["S255-worlddof","World Depth of Field"],
    DofWeaponDisable:["S255-weapondof","Weapon Depth of Field"]
  };
  const remainingNames = {
    ImmerseSpatialAudio:["S266-immerse","Enhanced Headphone Mode"],
    ImmersePersonalization:["S266-profile","Immerse Spatial Audio Profile"],
    VoiceOutputVolumeBoost:["S274-boost","Voice Chat Volume Boost"],
    VoiceInputVolumeBoost:["S285-boost","Microphone Level Boost"],
    MuteLicensedMusic:["S302-music","Mute Licensed Music"],
    Language:["S343-language","Preferred Language"],
    SubtitlesDMZ:["S306-dmz","DMZ"]
  };
  const observedRegistry = new Set(["O047","O060","O092","R316","O131","O132","O133",
    "O187","O188","O189","O190","O191","O192","O196","O197","O235",
    ...Array.from({length:18},(_,i)=>"O"+(215+i))]);
  const currentMenuNames = new Set(["GyroBehaviorWeapon","GyroBehaviorWeaponSensitivityHip",
    "GyroBehaviorWeaponSensitivityADS","GyroTurretVehicleEnabled",...Object.keys(mouseNames),...Object.keys(graphicsNames),...Object.keys(remainingNames)]);
  // Additional rows that the menu shows without Hidden settings.
  function listedByDefault(p, controls = {}) {
    return !!p.standard || observedRegistry.has(p.rid) ||
      (p.evidence==="suggested" && currentMenuNames.has(controls[p.ids[0]]?.name));
  }
  // Developer details never changes this. It adds detail to the same rows in the same places.
  function visible(pages, extras, expanded, controls = {}) {
    const byAnchor = new Map();
    for (const p of expanded ? extras : extras.filter(p => listedByDefault(p, controls))) {
      if (!byAnchor.has(p.after)) byAnchor.set(p.after,[]);
      byAnchor.get(p.after).push(p);
    }
    return pages.filter(p => p.rid.startsWith("S")).flatMap(p => [p,...(byAnchor.get(p.rid) || [])]);
  }
  // Presentation only. Keep the canonical menu IDs, exact selectors and writer rules intact.
  // Current in-game captures supersede the older registry's layout, not its stored-value evidence.
  // Preserve the canonical pages and import slots. A linked preset is not a single writable value.
  function components(page, controls, enabled) {
    const labels = {
      S244:{ReflectionProbeRelighting:"Reflection Probe Relighting",ReflectionProbeHalfResolution:"Half Resolution Reflections"},
      S249:{WaterCausticsMode:"Water Caustics",WaterWaveWetness:"Wave Wetness"},
      S082:{ToggleQuickInventory:"Toggle Quick Inventory",ToggleQuickInventoryDynamic:"Dynamic Inventory Toggle"},
      S189:{SprintCancelsReloadGpad:"Tac-Sprint Cancels Reload"},
      O078:{SprintCancelsReloadKBM:"Tac-Sprint Cancels Reload"}
    };
    if (["S189","O078"].includes(page.rid)) {
      const primary = page.ids.filter(id => controls[id]?.kind === "bool");
      if (primary.length === 1)
        return [{...page, ids:primary, variants:1,
          note:"A separate string record stores off or on with the Boolean choice."}];
    }
    if (["S093","S196"].includes(page.rid)) {
      const primary = page.ids.filter(id => controls[id]?.kind === "i32");
      if (primary.length === 1 && controls[primary[0]].access === "EDIT")
        return [{...page, ids:primary, variants:1, note:"The matching saved delay token updates with this choice."}];
    }
    if (page.rid === "S276" && enabled) {
      const id = Object.keys(controls).find(id=>controls[id].key==="A85884AD@0" && controls[id].trial);
      if (id) return [page,{...page,rid:"S276-mute",label:"Voice Mute Strategy",evidence:"profile",
        ids:[id],variants:1,role:"",note:"Separate field. Its link to Game Chat Voice is unconfirmed."}];
    }
    const inventory = page.rid === "S082";
    const names = labels[page.rid];
    if (!names || (inventory && !enabled)) return [page];
    const parts = page.ids.filter(id=>{
      const c=controls[id];
      return c && Object.hasOwn(names,c.name) && (inventory ? c.trial : c.portable?.native && c.access==="EDIT");
    });
    if (!parts.length) return [page];
    return parts.map((id,i)=>({...page,rid:i ? page.rid+"-part" : page.rid, label:names[controls[id].name],
      role:"",evidence:"profile",ids:[id],variants:1,
      note:"Changes only this component. The combined "+page.label+" presets are unconfirmed."}));
  }
  function present(pages, controls, enabled=false) {
    const movement = "Movement Behaviors", combat = "Combat Behaviors";
    const motion = "Motion Sensor Function Aiming";
    const weapon = "Motion Sensor Function: Weapon Control", camera = "Motion Sensor Function: Camera Control";
    const zoom = "Motion Sensor Function Custom Sensitivity Per Zoom";
    const flick = "Flick Stick Activation";
    const byRid = new Map(pages.map(p => [p.rid,p]));
    const moved = new Map();
    const move = (rid, props) => {if (byRid.has(rid)) moved.set(rid,{...byRid.get(rid),...props});};
    move("S174",{subtab:"Aiming",section:"Aiming"});
    for (const rid of ["S122","S124","S125","S126","S127"]) move(rid,{
      section:"Aiming",parent:rid === "S124" ? "" : "Look Inversion"});
    move("S161",{subtab:"Combat",section:combat+" / More"});
    move("S141",{section:camera});
    move("S142",{section:camera,label:"Motion Sensor Function Advanced Settings"});
    move("S187",{section:combat+" / More"});
    move("O037",{section:movement+" / More",label:"Combat Roll Behavior"});
    move("O041",{section:combat+" / More"});
    for (let n=7;n<=29;n++) {
      const rid="O"+String(n).padStart(3,"0");
      move(rid,{section:motion,parent:n>=17 && n<=22 ? zoom : n>=26 ? flick : ""});
    }
    move("O016",{section:motion,parent:"",label:zoom});
    move("O021",{section:motion,parent:zoom,label:"Motion Sensor Function ADS Sens. Multiplier (8x-9x Zoom)"});
    const names = {
      GyroBehaviorWeapon:[weapon,"Motion Sensor Function Behavior"],
      GyroBehaviorWeaponSensitivityHip:[weapon,"Hip Sensitivity"],
      GyroBehaviorWeaponSensitivityADS:[weapon,"ADS Sensitivity"],
      AdsGyroSensitivityMultiplier:[motion,"Motion Sensor Function ADS Sensitivity Multiplier"],
      GyroTurretVehicleEnabled:[motion,"Turret Vehicle Motion Controls"]
    };
    const named = new Map();
    for (const p of pages) {
      if (p.tab !== "Controller" || p.subtab !== "Aiming" || !p.ids.length) continue;
      const name=controls[p.ids[0]]?.name;
      if (p.extra && Object.hasOwn(names,name)) {
        const [section,label] = names[name];
        const row={...p,section,label};
        named.set(name,row);
        moved.set(p.rid,row);
      }
    }
    // The old multiplier was only exposed in Quick Settings. Reuse its exact linked selector.
    if (!named.has("AdsGyroSensitivityMultiplier") && byRid.has("S012")) {
      const row={...byRid.get("S012"),rid:"S012-aiming",tab:"Controller",subtab:"Aiming",
        section:motion,label:names.AdsGyroSensitivityMultiplier[1]};
      named.set("AdsGyroSensitivityMultiplier",row);
    }
    const at = rid => moved.get(rid) || byRid.get(rid);
    const gyro = [...Array.from({length:8},(_,i)=>at("O"+String(7+i).padStart(3,"0"))),
      named.get("AdsGyroSensitivityMultiplier"),
      ...Array.from({length:15},(_,i)=>at("O"+String(15+i).padStart(3,"0"))),
      named.get("GyroTurretVehicleEnabled")].filter(Boolean).map(p=>({...p,advanced:true})); // the page S142 opens
    const aims = [at("S174"), ...Array.from({length:8},(_,i)=>at("S"+(114+i))),
      at("S124"),at("S122"),at("S125"),at("S126"),at("S127"),at("S123"),
      ...Array.from({length:13},(_,i)=>at("S"+(128+i))),
      named.get("GyroBehaviorWeapon"),named.get("GyroBehaviorWeaponSensitivityHip"),
      named.get("GyroBehaviorWeaponSensitivityADS"),at("S141"),at("S142"),...gyro].filter(Boolean);
    const advanced = byRid.has("S160") && {...byRid.get("S160"),rid:"S160-more",ids:[],variants:0,
      label:"Movement Advanced Settings",evidence:"none",role:"header",parent:""};
    const moveRows = [...Array.from({length:6},(_,i)=>at("S"+(155+i))),advanced,
      ...Array.from({length:6},(_,i)=>at("S"+(162+i))),at("O037"),at("S168"),
      ...Array.from({length:12},(_,i)=>at("S"+(143+i))),
      ...Array.from({length:5},(_,i)=>at("S"+(169+i)))].filter(Boolean);
    const splitMount = p => {
      if (!p) return [];
      // A missing or drifted descriptor must never redirect one row to the other.
      return [["28B0BF82@0","Movement"],["3704E632@0","View"]].map(([key,suffix],index)=>({
        ...p,rid:index ? "S187-view" : "S187",
        label:"Weapon Mount Exit ("+suffix+")",variants:1,ids:p.ids.filter(id=>controls[id]?.key===key)
      }));
    };
    const combatRows=[...Array.from({length:12},(_,i)=>at("S"+(175+i))),...splitMount(at("S187")),
      at("S188"),at("S161"),at("S190"),at("S191"),at("S189"),at("S192"),at("O041"),
      ...Array.from({length:6},(_,i)=>at("S"+(193+i)))].filter(Boolean);
    // The extra records that are not in the capture are retained, never discarded.
    const sections=new Map([["Aiming",aims],["Movement",moveRows],["Combat",combatRows]]);
    const used=new Set([...aims,...moveRows,...combatRows].map(p=>p.rid));
    const done=new Set();
    const controllerPages = pages.flatMap(p => {
      if (p.tab !== "Controller" || !sections.has(p.subtab)) return [p];
      const result=[];
      if (!done.has(p.subtab)) {
        done.add(p.subtab);
        result.push(...sections.get(p.subtab));
      }
      if (!used.has(p.rid)) result.push(p);
      return result;
    });
    return presentRemaining(presentGraphics(presentKeyboard(presentKeybinds(presentMouse(controllerPages,controls)),controls),controls),controls)
      .flatMap(page=>components(page,controls,enabled));
  }
  function presentMouse(pages, controls) {
    const mouse="Mouse", advanced="Mouse / Advanced", inversion="Look Inversion",
      zoom="Custom Sensitivity Per Zoom", calibration="Mouse Calibration";
    const mousePages=pages.filter(p=>p.tab==="Keyboard & Mouse" && p.subtab==="Mouse");
    if (!mousePages.length) return pages;
    const byRid=new Map(mousePages.map(p=>[p.rid,p])), byName=new Map(), used=new Set();
    for (const p of mousePages) {
      const name=controls[p.ids[0]]?.name;
      if (p.extra && Object.hasOwn(mouseNames,name) && !byName.has(name)) byName.set(name,p);
    }
    const row=(rid, props={})=>{
      const p=byRid.get(rid);
      if (!p) return null;
      used.add(p.rid);
      return {...p,...props};
    };
    const named=(name,section,parent="")=>{
      const p=byName.get(name);
      if (!p) return null;
      used.add(p.rid);
      const [rid,label]=mouseNames[name];
      return {...p,rid,sourceRid:p.rid,section,parent,label};
    };
    const header=(rid,label,section)=>({
      rid,tab:"Keyboard & Mouse",subtab:mouse,section,label,parent:"",ids:[],variants:0,
      evidence:"none",role:"header"
    });
    const wheel=pages.find(p=>p.rid==="S002" && p.tab==="Quick Settings");
    // Both cursor toggles have existing native rules. Bind the exact system
    // signatures, not a similarly named account or overlay cursor field.
    const nativeCursor=(rid,name,label,sourceRid)=>{
      const id="s.1.0.cod26.txt/0/"+name+"@1/bool", c=controls[id];
      const base=placeholder(rid,"Keyboard & Mouse",mouse,advanced,label,"pending");
      if (!c || c.a!==17649 || c.b!==48403 || c.name!==name) return base;
      return {...base,sourceRid,ids:[id],variants:1,evidence:"name",role:""};
    };
    const constrain=pages.find(p=>p.rid==="S201" && p.tab==="Graphics");
    const cursor=nativeCursor("S028-os-cursor","UseOSCursors","Use System Mouse Cursor");
    const confined=nativeCursor("S201-mouse","ConstrainMouse","Constrain Mouse to Game Window","S201");
    const zoomNames=["ADSLowZoomSensitivity","ADS2xZoomSensitivity","ADS4xZoomSensitivity",
      "ADS6xZoomSensitivity","ADS8xZoomSensitivity","ADSHighZoomSensitivity"];
    const rows=[
      ...Array.from({length:10},(_,i)=>row("S"+String(i+15).padStart(3,"0"))),
      header("S025-group",inversion,mouse), row("S025",{parent:inversion}),
      row("O047",{section:mouse,parent:inversion}),
      named("MouseGroundVehicleInvertPitch",mouse,inversion),
      named("MouseFlyingVehicleInvertPitch",mouse,inversion),
      row("S026"),row("S027"),row("S028"),
      row("O051",{section:advanced,label:zoom}),
      ...zoomNames.map(name=>named(name,advanced,zoom)),
      named("ADSTimingSensitivity",advanced),
      row("O059",{section:advanced,note:"Stored Boolean. The Legacy / Relative captions have not been mapped to both values."}),
      row("O060",{section:advanced,note:"Stored Boolean. The menu choice mapping still needs a paired game capture."}),
      named("MouseMonitorDistanceCoeff",advanced),
      header("S028-calibration",calibration,advanced),
      named("MouseAcceleration",advanced,calibration),named("MouseFilter",advanced,calibration),
      named("MouseSmoothing",advanced,calibration),
      wheel && {...wheel,rid:"S002-mouse",tab:"Keyboard & Mouse",subtab:mouse,section:advanced,parent:calibration},
      cursor,confined,
      ...mousePages.filter(p=>!used.has(p.rid))
    ].filter(Boolean);
    let shown=false;
    return pages.flatMap(p=>{
      // The current menu places Constrain Mouse here rather than Graphics.
      if (p===constrain && confined.ids.length && p.ids.length===1 && p.ids[0]===confined.ids[0]) return [];
      if (p.tab!=="Keyboard & Mouse" || p.subtab!==mouse) return [p];
      if (shown) return [];
      shown=true;
      return rows;
    });
  }
  // Reorder a presentation without dropping old, conditional or additional controls.
  function project(pages, tab, groups, used) {
    const done=new Set();
    return pages.flatMap(p=>{
      if (p.tab!==tab || !groups.has(p.subtab)) return [p];
      const result=[];
      if (!done.has(p.subtab)) {
        done.add(p.subtab);
        result.push(...groups.get(p.subtab).filter(Boolean));
      }
      if (!used.has(p.rid)) result.push(p);
      return result;
    });
  }
  function placeholder(rid,tab,subtab,section,label,role="pending",note="") {
    return {rid,tab,subtab,section,label,parent:"",ids:[],variants:0,evidence:"none",role,note:note || (role==="pending" ? "No verified stored-record mapping yet." : "")};
  }
  // Action names and grouping observed in the current PC keybind menu.
  // These are view-only landmarks, not bindings, identifiers or default keys.
  // In particular, repeated labels across contexts must remain distinct.
  const keybindGroups = [
    ["movement","Movement Keybinds",["Move Forward","Move Backward","Move Left","Move Right","Walk",
      "Auto Move Forward","Jump/Stand/Mantle","Prone/Dive","Change Stance/Slide/Dive","Crouch/Slide",
      "Sprint/Tactical Sprint/Focus"],"Movement Advanced Keybinds"],
    ["move","Move",["Sprint","Tactical Sprint","Open Parachute","Cut Parachute"]],
    ["stance","Stance",["Stance Up","Stance Down","Slide","Dive","Mantle","Last Stand Give Up"]],
    ["view","View",["Change Camera Side","Parachute Free Look","Center View","Look Up","Look Down","Look Left","Look Right"]],
    ["combat","Combat Keybinds",["Fire Weapon","Aim Down Sight","Reload","Next Weapon","Weapon Inspect",
      "Weapon Mount","Tactical Stance","Fire Mode","Melee/Finishing Move","Lethal Equipment","Tactical Equipment",
      "Field Upgrade","Armor Plate/Drop Item","Interact","Killstreak 1"],"Combat Advanced Keybinds"],
    ["weapon","Weapon",["Previous Weapon","Interact/Reload","Focus","Change Zoom/Scope Actions",
      "Switch to First Weapon","Switch to Second Weapon","Switch to Melee Weapon"]],
    ["equipment","Equipment",["Detonate C4","Night Vision Goggles"]],
    ["killstreaks","Killstreaks",["Last Earned Killstreak"]],
    ["vehicle","Vehicle Keybinds",[],"Vehicle Keybinds"],
    ["ground-move","Ground Vehicle – Movement",["Move Forward","Move Backward","Turn Left","Turn Right",
      "Drift/Handbrake","Next Seat","Previous Seat","Auto Drive Forward","Center Camera/Free Look"]],
    ["ground-combat","Ground Vehicle – Combat",["Fire/Detonate","Zoom","Previous Weapon","Next Weapon",
      "Lean Out/Lean In","Climb onto Roof","Horn"]],
    ["air-move","Air Vehicle – Movement",["Move Forward","Move Backward","Turn Left","Turn Right","Ascend","Descend",
      "Next Seat","Previous Seat","Auto Fly Forward"]],
    ["air-combat","Air Vehicle – Combat",["Fire","Zoom","Use Flares","Previous Weapon","Next Weapon","Horn"]],
    ["missile","Missile Killstreaks",["Missile Fire/Detonate","Missile Boost"]],
    ["overlay","Overlay Keybinds",["Scoreboard (Warzone)","Inventory/Backpack","Map","Ping",
      "Text Chat (Last Used Chat Channel)","Text Chat (Match Channel)","Text Chat (Team Channel)",
      "Text Chat (Party Channel)","Gameplay Statistics (Warzone)"],"Overlay Advanced Keybinds"],
    ["backpack","Backpack",["Drop","Drop All","Equip Item","Request"]],
    ["map","Map",["Center Map","Toggle Legend","Zoom In","Zoom Out","Overlay Ping","Delete Pings"]],
    ["ping","Ping",["Ping Wheel","Danger Ping"],"Theater Mode Keybinds"],
    ["spectate","Camera & Spectate",["Down","Up","Change Camera Perspective","Spectate Previous Player","Spectate Next Player"]],
    ["media","Media Controls",["Pause Replay","Skip Backward","Skip Forward","Skip Event Backwards","Skip Event Forwards",
      "Slow Down","Speed Up","Record"]],
    ["hud","HUD",["Toggle Controls UI","Toggle HUD","Night Vision Goggles"]],
    ["menu","Menu Action",["Social Menu","Chat Channels","Settings Menu","Push to Talk"],"Menu Advanced Keybinds"],
    ["shortcuts","Shortcuts",["Dismiss Menus","Mute Microphone","Mute Sound","Disconnect from Chat Channel",
      "Settings Quick Search","Keyboard Preview","Notification Quick Action","Dismiss Notification"]],
    ["navigation","Navigation",["Unbind Key","Confirm Selection","Back","Navigate to Previous Tab","Navigate to Next Tab",
      "Navigate Up","Navigate Down","Navigate Left","Navigate Right","Navigate Next","Open Contextual Menu","Hide Settings Details"]],
    ["menu-actions","Menu Action",Array.from({length:10},(_,i)=>"Menu Action "+(i+1))]
  ];
  function presentKeybinds(pages) {
    const tab="Keyboard & Mouse", subtab="Keybinds";
    const existing=pages.filter(p=>p.tab===tab && p.subtab===subtab);
    if (!existing.length) return pages;
    const known=["S029","S030","S031","S032"];
    const slug=label=>label.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    const rows=keybindGroups.flatMap(([code,section,labels,advanced])=>{
      // A group that ends in its own Advanced Keybinds row is an ordinary one. The rest sit behind such a row.
      const ordinary=/ Advanced Keybinds$/.test(advanced || "");
      const actions=labels.map(label=>({
        ...placeholder("KB-"+code+"-"+slug(label),tab,subtab,section,label,"keybind",
          "The saved primary and secondary bindings are not decoded. Change this action in the game."),
        keybindSlots:true,advanced:!ordinary,
        parent:code==="overlay" && label.startsWith("Text Chat") && label!=="Text Chat (Last Used Chat Channel)" ?
          "Text Chat (Last Used Chat Channel)" : ""
      }));
      if (advanced) actions.push(placeholder("KB-"+code+"-more",tab,subtab,section,advanced,"header",
        "Navigate to the related action group. Individual bindings are not decoded."));
      return actions;
    });
    const ordered=[...known.map(id=>existing.find(p=>p.rid===id)).filter(Boolean),...rows,
      ...existing.filter(p=>!known.includes(p.rid))];
    let shown=false;
    return pages.flatMap(p=>{
      if (p.tab!==tab || p.subtab!==subtab) return [p];
      if (shown) return [];
      shown=true;
      return ordered;
    });
  }
  function presentKeyboard(pages, controls) {
    const tab="Keyboard & Mouse", movement="Movement Behaviors", combat="Combat Behaviors",
      moveMore="Move", combatMore="Combat Behaviors / More", overlay="Overlay Behaviors / More";
    const pageMap=new Map(pages.filter(p=>p.tab===tab && ["Movement","Combat"].includes(p.subtab)).map(p=>[p.rid,p]));
    if (!pageMap.size) return pages;
    const used=new Set();
    const row=(rid,props={})=>{
      const p=pageMap.get(rid); if (!p) return null;
      used.add(rid); return {...p,...props};
    };
    const missing=(rid,sub,section,label,role,note)=>placeholder(rid,tab,sub,section,label,role,note);
    const movementRows=[
      ...["S045","S046","S047","S048","S049","S050","S051"].map(r=>row(r)),
      missing("S051-more","Movement",movement,"Movement Advanced Settings","header"),
      ...["S053","S055","S056","S057"].map(r=>row(r,{section:moveMore,advanced:true})),
      row("O073",{section:moveMore,parent:"Slide/Dive Behavior"}),
      ...["S058","S059","S061"].map(r=>row(r,{section:moveMore,advanced:true})),
      row("O071",{section:moveMore,advanced:true,label:"Combat Roll Behavior"}),
      ...["S062","S063","S065"].map(r=>row(r)),
      ...Array.from({length:12},(_,i)=>row("S"+String(i+33).padStart(3,"0"))),
      missing("S066-vehicle","Movement","Vehicle Behaviors","Vehicle Behaviors","header"),
      ...["S068","S069","S070","S071"].map(r=>row(r))
    ];
    const combatRows=[
      ...["S072","S073","S074","S076","S079"].map(r=>row(r)),
      missing("S079-alternate","Combat",combat,"Alternate Equipment Throw","pending"),
      row("S080"),
      row("O074",{section:combatMore}),
      missing("S080-mount","Combat",combatMore,"Weapon Mount Exit","pending",
        "The keyboard menu shows a single choice. The two historical keyboard delay records have not been isolated. Controller Movement/View records are not substitutes."),
      row("S075",{section:combatMore}),
      row("O076",{section:combatMore}),row("O077",{section:combatMore}),
      row("S052",{subtab:"Combat",section:combatMore}),
      row("O078",{section:combatMore}),row("O079",{section:combatMore}),
      row("O080",{section:combatMore}),row("S078",{section:combatMore}),
      ...["O081","O082","O083","O084"].map(r=>row(r,{section:combatMore})),
      ...["S081","S082","S083","S084","S085","S086","S088"].map(r=>row(r)),
      ...["S089","S090","S091","S092","S093"].map(r=>row(r,{section:overlay})),
      row("S087",{section:overlay}),row("S094",{section:overlay})
    ];
    // S001 was a historical Quick Settings alias. Its current exact selectors
    // belong to the controller, not the keyboard menu. Keep the source ID stable.
    const corrected=pages.flatMap(p=>{
      if (p.tab!=="Quick Settings" || p.rid!=="S001") return [p];
      return [["28B0BF82@0","Movement","S001"],["3704E632@0","View","S001-view"]].map(([key,label,rid])=>({
        ...p,rid,section:"Controller",label:"Weapon Mount Exit ("+label+")",variants:1,
        ids:p.ids.filter(id=>controls[id]?.key===key)
      }));
    });
    return project(corrected,tab,new Map([["Movement",movementRows],["Combat",combatRows]]),used);
  }
  function presentGraphics(pages,controls) {
    const tab="Graphics", display="Display", power="Power Saving", hdr="High Dynamic Range (HDR)",
      global="Global Quality", advanced="Advanced Quality Settings", details="Details & Textures",
      shadow="Shadow & Lighting", env="Environment", scaling="Upscaling & Anti-Aliasing",
      post="Post Processing Effects", field="Field of View", camera="Camera";
    const list=pages.filter(p=>p.tab===tab);
    if (!list.length) return pages;
    const byRid=new Map(list.map(p=>[p.rid,p])), byName=new Map(), used=new Set();
    for (const p of list) {
      const name=controls[p.ids[0]]?.name;
      if (p.extra && Object.hasOwn(graphicsNames,name) && !byName.has(name)) byName.set(name,p);
    }
    const row=(rid,props={})=>{
      const p=byRid.get(rid); if (!p) return null;
      used.add(rid); return {...p,...props};
    };
    const named=(name,subtab,section,parent="",note="")=>{
      const p=byName.get(name); if (!p) return null;
      used.add(p.rid);
      const [rid,label]=graphicsNames[name];
      return {...p,rid,sourceRid:p.rid,subtab,section,parent,label,...(note?{note}:{})};
    };
    const missing=(rid,sub,section,label,role,note)=>placeholder(rid,tab,sub,section,label,role,note);
    const displayRows=[
      ...["DisplayMode","Monitor","GPUName","RefreshRate","Resolution","AspectRatio"].map(n=>named(n,"Display",display)),
      missing("S199-preload","Display",display,"Background Shader Preloading"),
      missing("S199-restart","Display",display,"Restart Shader Preloading","action","This action is available only in the game."),
      row("S199"),row("S200",{label:"SDR Calibration and Brightness"}),row("S202"),
      ...["S203","S204","S205","S206","S207","S208","S209"].map(r=>row(r,{section:power})),
      row("S210",{section:power,label:"Reduce Menu Render Resolution"}),row("S211",{section:power}),
      named("SustainabilityReduceQualityIdle","Display",power),row("S212",{section:power}),
      row("S213"),row("S215",{section:hdr,label:"HDR Calibration and Brightness"})
    ];
    const qualityRows=[
      row("S216"),
      missing("S216-framegen","Quality",global,"Frame Generation","header",
        "Vendor-specific stored controls are separate. The shared menu choice mapping has not been confirmed."),
      ...["DLSSFrameGeneration","FSRFrameInterpolation","IntelXeFG"].map(n=>named(n,"Quality",global,"Frame Generation")),
      row("S223",{section:global,label:"Ray Tracing"}),
      row("S224",{section:global,parent:"Ray Tracing",label:"Ray Tracing Denoiser"}),
      missing("S224-more","Quality",global,"Advanced Quality Settings","header"),
      ...["S217","S218","S219"].map(r=>row(r,{section:advanced,advanced:true})),
      row("S225",{section:details}),
      ...["S227","S228","S230","S231","S232","S233","S234"].map(r=>row(r)),
      missing("S234-surface","Quality",details,"Surface Quality","pending","ShadingQuality is a possible lead, but its menu association is not isolated."),
      ...["S235","S236","S237","S238","S239"].map(r=>row(r)),
      missing("S239-video","Quality",details,"In-Game Video Quality","pending","CinematicQuality is a possible lead, but its menu association is not isolated."),
      row("S240"),named("ShadowFilteringQuality","Quality",shadow),
      ...["S241","S242","S243","S244"].map(r=>row(r)),
      named("TerrainQuality","Quality",env),row("S246"),row("S247"),row("S248",{label:"Weather Grid Volumes Quality"}),row("S249"),
      row("S220",{section:scaling,label:"Resolution Scaling Technique"}),
      row("S221",{section:scaling,parent:"Resolution Scaling Technique"}),
      named("DLSSModelUI","Quality",scaling,"Resolution Scaling Technique"),
      row("S222",{section:scaling,parent:"",label:"Sharpness (NVIDIA DLSS)"}),
      row("S226",{section:scaling}),
      row("S255",{subtab:"Quality",section:post}),row("S256",{subtab:"Quality",section:post}),
      named("DofWorldDisable","Quality",post,"","Stored Disable flag; display polarity has not been verified against the menu."),
      named("DofWeaponDisable","Quality",post,"","Stored Disable flag; display polarity has not been verified against the menu."),
      row("S257",{subtab:"Quality",section:post})
    ];
    const viewRows=[row("S250"),missing("S250-enhanced","View",field,"Enhanced FOV"),
      ...["S251","S253","S254"].map(r=>row(r)),
      ...["S258","S259","S262","S263"].map(r=>row(r,{section:camera}))];
    return project(pages,tab,new Map([["Display",displayRows],["Quality",qualityRows],["View",viewRows]]),used);
  }
  // These tabs formerly had no subnavigation. Project the current sections while
  // retaining every unmatched historical row (or its exact mirror).
  function presentRemaining(pages,controls) {
    const audioTab="Audio", interfaceTab="Interface", accountTab="Account & Network";
    function whole(tab,build,fallback) {
      const list=pages.filter(p=>p.tab===tab);
      if (!list.length) return;
      const byRid=new Map(list.map(p=>[p.rid,p])), byName=new Map(), used=new Set();
      for (const p of list) {
        const name=controls[p.ids[0]]?.name;
        if (p.extra && Object.hasOwn(remainingNames,name) && !byName.has(name)) byName.set(name,p);
      }
      const row=(rid,subtab,section,props={})=>{
        const p=byRid.get(rid); if (!p) return null;
        used.add(rid); return {...p,subtab,section,...props};
      };
      const named=(name,subtab,section,parent="",note="")=>{
        const p=byName.get(name); if (!p) return null;
        const [rid,label]=remainingNames[name]; used.add(p.rid);
        return {...p,rid,sourceRid:p.rid,label,subtab,section,parent,...(note?{note}:{})};
      };
      const missing=(rid,sub,section,label,role,note)=>placeholder(rid,tab,sub,section,label,role,note);
      const ordered=build(row,named,missing).filter(Boolean);
      const rest=list.filter(p=>!used.has(p.rid)).flatMap(p=>fallback(p,pages));
      let shown=false;
      pages=pages.flatMap(p=>{
        if (p.tab!==tab) return [p];
        if (shown) return [];
        shown=true; return [...ordered,...rest];
      });
    }
    whole(audioTab,(r,n,m)=>{
      const a="Audio", v="Voice Chat", volumes="Volumes", device="Audio Device",
        global="Global", fun="Functionality", mic="Microphone";
      return [
        ...["S268","S269","S270","S271","S272","S273"].map(id=>r(id,a,volumes)),
        r("S265",a,device),r("S266",a,device),
        n("ImmerseSpatialAudio",a,device,"","The native Immerse enable flag is shown under the matching historical Enhanced Headphone Mode label."),
        m("S266-config",a,device,"Enhanced Headphone Mode Configuration","action","Open the configuration in the game."),
        n("ImmersePersonalization",a,device,"","Stored Boolean. The profile choice labels have not been paired with their stored values."),
        r("S264",a,global),r("S296",a,global),r("S297",a,global,{parent:"Mono Audio"}),
        r("S302",a,global),n("MuteLicensedMusic",a,global),r("O235",a,global),
        m("O235-config",a,global,"Configure Frequency Intensity","header"),
        r("S298",a,fun),m("S298-alerts",a,fun,"Headshot & Kill Alerts"),
        r("S274",v,v),n("VoiceOutputVolumeBoost",v,v,"Voice Chat Volume"),
        r("S275",v,v),r("S278",v,v),r("S276",v,v),r("S279",v,v),
        m("S279-direction",v,v,"Directional Team Chat"),
        r("S285",v,mic),n("VoiceInputVolumeBoost",v,mic,"Microphone Level"),
        r("S286",v,mic),r("S280",v,mic),r("S281",v,mic),
        r("S282",v,mic,{label:"Open Mic Threshold",note:"Stored amplitude threshold. The visible game slider conversion has not been verified."}),
        r("S283",v,mic,{parent:""}),r("S284",v,mic)
      ];
    },(p,all)=>{
      if (/^S28[7-9]$|^S29[0-3]$/.test(p.rid) && p.ids.length &&
          all.some(q=>q.tab===interfaceTab && q.ids.length===p.ids.length &&
            p.ids.every(id=>q.ids.includes(id)))) return []; // exact subtitle mirror
      const subtab=["Voice Chat","Microphone"].includes(p.section) ? "Voice Chat" : "Audio";
      return [{...p,subtab}];
    });
    whole(interfaceTab,(r,n,m)=>{
      const g="Global", read="Readability", hud="Gameplay HUD", menu="Menu", tele="Telemetry",
        h="HUD", cross="Crosshair", widget="Widget Visibility", motion="Motion Reduction", splash="Splash Notifications";
      const callout="Callout Messaging", updates="Updates & Alerts";
      const wz=r("S316",hud,h,{label:"Minimap Shape (Warzone)"});
      const shapes=wz ? [
        {...wz,ids:wz.ids.filter(id=>controls[id]?.key==="F9E81DF9@0"),variants:1},
        {...wz,rid:"S316-mp",label:"Minimap Shape (Multiplayer/Zombies)",ids:wz.ids.filter(id=>controls[id]?.key==="CCEFA249@0"),variants:1}
      ] : [];
      const minimap=r("O133",hud,widget,{label:"Minimap"});
      if (minimap) {
        // The historical row also has an opacity float. Keep it as its own selectable variant,
        // but prefer the exact Boolean sibling for the visible toggle.
        minimap.ids=[...minimap.ids].sort((a,b)=>Number(controls[b]?.kind==="bool")-Number(controls[a]?.kind==="bool"));
        minimap.note="The Boolean and opacity records are separate stored variants; the game-menu choice is not fully isolated.";
      }
      return [
        n("Language",g,read),r("S346",g,menu),r("S343",g,menu),r("O090",g,menu),r("S345",g,menu),
        r("S329",g,tele),...Array.from({length:9},(_,i)=>r("S"+(330+i),g,tele,
          i===1?{label:"Ping"}:{})),
        r("O092",g,tele,{label:"Input Latency",parent:"Telemetry"}),
        ...["S339","S341","S342"].map(id=>r(id,g,tele)),
        m("S303-visual",read,read,"Visual Support Preset","preset","Apply this multi-setting preset in the game."),
        r("S303",read,read),...["S304","S305","S306","S307"].map(id=>r(id,read,read)),
        n("SubtitlesDMZ",read,read,"Subtitles"),r("S308",read,read),
        m("S308-english",read,read,"English Voice-Over"),
        ...["S310","S311","S312","S313"].map(id=>r(id,read,read)),
        r("S315",hud,h),...shapes,r("S317",hud,h,{label:"Minimap Rotation"}),
        r("R316",hud,h),r("S318",hud,h,{label:"Compass"}),r("O192",hud,h),
        r("S328",hud,h,{label:"Tac Sprint Stamina Bar"}),r("S327",hud,h),
        r("S326",hud,h),r("S325",hud,h),r("O187",hud,h),r("O188",hud,h),
        r("O189",hud,h),r("O190",hud,h,{parent:"Custom Ping Duration"}),r("O191",hud,h),
        m("S328-camo",hud,h,"Respawn Camo"),m("S328-loot",hud,h,"Loot Card Display"),
        r("S319",hud,cross,{label:cross}),r("S320",hud,cross,{parent:cross}),
        r("S321",hud,cross,{parent:cross}),
        r("S322",hud,cross,{label:"Crosshair Dot Scale (stored)",parent:cross,
          note:"The numeric scale and text variant are separate. Menu choice mapping is not yet confirmed."}),
        r("O196",hud,cross,{parent:cross}),r("O197",hud,cross,{parent:cross}),
        r("S323",hud,cross),r("S324",hud,cross),
        minimap,r("O131",hud,widget,{label:"Minimap (Zombies)"}),r("O132",hud,widget,{label:"Minimap (Co-op)"}),
        m("S328-motion",hud,motion,"Motion Sickness Reduction Preset","preset","Apply the preset in the game."),
        m("S328-line",hud,motion,"Horizontal Line Preset","preset","Apply the preset in the game."),
        {...m("S328-advancedmotion",hud,motion,"Advanced Motion Sickness Control","header"),advanced:true},
        ...Array.from({length:13},(_,i)=>r("O"+(200+i),hud,motion,{parent:"Advanced Motion Sickness Control"})),
        m("S328-achieve",hud,splash,"Achievement Messaging"),
        m("S328-callout",hud,splash,callout,"header","Individual callouts have historical record links. The combined preset mapping is unverified."),
        ...Array.from({length:8},(_,i)=>r("O"+(215+i),hud,splash,{parent:callout})),
        m("S328-updates",hud,splash,updates,"header","Individual alerts have historical record links. The combined preset mapping is unverified."),
        ...[223,224,225,226,228,229,230].map(i=>r("O"+i,hud,splash,{parent:updates})),
        r("O231",hud,splash),r("O232",hud,splash)
      ];
    },p=>{
      const subtab=p.section.startsWith("HUD") || ["Crosshairs","Motion Reduction"].includes(p.section) ?
        "Gameplay HUD" : p.section.startsWith("Subtitles") || p.section.includes("Readability") ||
        p.section.includes("High Contrast") ? "Readability" : "Global";
      return [{...p,subtab}];
    });
    whole(accountTab,(r,n,m)=>{
      const s="", online="Online", filters="Content Filters", privacy="Privacy", alerts="Notification Alerts",
        agreement="User Agreements";
      const account=(rid,label)=>m(rid,s,online,label,"account","Manage this account action in the game.");
      const action=(rid,section,label)=>m(rid,s,section,label,"action","Open this page in the game.");
      // Do not promote the synchronization setting by name or pick same-name
      // account/local siblings. The one exact system signature is view-only.
      const cloudId="s.1.0.cod26.txt/0/ConfigCloudStorageEnabled@0/bool", c=controls[cloudId];
      const cloud=m("S350-cloud",s,online,"Cloud Settings","pending","Synchronization remains game-managed; the editor never changes it.");
      if (c?.access==="READ ONLY" && c.a===57752 && c.b===20945) {
        Object.assign(cloud,{ids:[cloudId],variants:1,evidence:"name",role:"device"});
      }
      return [
        account("S347-activision","Activision Account"),account("S347-discord","Discord Account"),
        action("S347-import",online,"Import Settings"),action("S347-privacy",online,"Your Privacy Choices"),
        account("S347-2fa","Two-Factor Authentication"),cloud,
        account("S347-blocked","Blocked Players"),action("S347-network",online,"Network Info"),
        r("S347",s,filters),r("S348",s,filters),m("S348-camo",s,filters,"Respawn Camo"),
        m("S348-operators",s,filters,"MW4 Operators Only"),
        ...["S351","S350","S352","S354"].map(id=>r(id,s,privacy,{parent:""})),
        m("S354-comm",s,privacy,"Communication Preset","preset","Apply the preset in the game."),
        r("S349",s,privacy),
        m("S357-group",s,alerts,alerts,"header"),
        r("S357",s,alerts,{parent:alerts}),r("S358",s,alerts,{parent:alerts}),
        r("S364",s,alerts,{parent:alerts,label:"Game Channel Text Chat"}),
        r("S366",s,alerts,{parent:alerts,label:"Whispers Text Chat"}),
        r("O267",s,alerts,{parent:alerts}),m("S367-completion",s,alerts,"Player Completion"),
        r("O268",s,alerts,{parent:alerts}),
        action("S368-eula",agreement,"End User License Agreement"),action("S368-tos",agreement,"Terms of Use"),
        action("S368-policy",agreement,"Privacy Policy"),action("S368-credits","Credits","Credits")
      ];
    },p=>[p]);
    return pages;
  }
  // Quick Settings is seeded from the in-game favorites. The user's stars and removals apply on top.
  function quick(pages, all, favorites, stars, raw=[]) {
    const {added=[],removed=[]}=stars || {};
    const normal=pages.filter(p=>p.tab!=="Quick Settings");
    const defaults=pages.filter(p=>p.tab==="Quick Settings");
    const sections=new Map(), seen=new Set();
    const lists=(favorites || []).filter(list=>list.occupied);
    const seeded=lists.some(list=>list.ids.length);
    if (!seeded) for (const p of defaults) {
      // Only fall back to historical shortcuts when no saved favorite resolves.
      if (p.ids.some(id=>removed.includes(id))) continue;
      if (!sections.has(p.section)) sections.set(p.section,[]);
      sections.get(p.section).push({...p,subtab:""});
      for (const id of p.ids) seen.add(id);
    }
    for (const list of [...lists,{label:"",ids:added}]) {
      const device=list.label && (list.label.endsWith("Controller") ? "Controller" : "Keyboard & Mouse");
      for (const id of list.ids) {
        if (seen.has(id) || removed.includes(id)) continue;
        const candidates=[...normal,...all,...raw].filter(p=>!blocked(p) && p.ids.includes(id));
        const source=candidates.find(p=>p.tab===device) ||
          candidates.find(p=>p.tab!=="Quick Settings") || candidates[0];
        if (!source) continue;
        seen.add(id);
        const section=source.evidence==="raw" ? "Exact records" :
          source.tab==="Quick Settings" ? source.section : source.tab;
        if (!sections.has(section)) sections.set(section,[]);
        sections.get(section).push({...source,tab:"Quick Settings",subtab:"",section,parent:"",
          ids:[id],variants:1});
      }
    }
    if (!seen.size && !defaults.length) return pages;
    // The PC menu uses one list grouped by settings category, not device tabs.
    const order=["Controller","Keyboard & Mouse","Graphics","Audio","Interface","Account & Network"];
    const groups=[...order.filter(s=>sections.has(s)),...[...sections.keys()].filter(s=>!order.includes(s))];
    return [...groups.flatMap(s=>sections.get(s)),...normal];
  }
  function keybindNote(info) {
    const note="Unknown means not decoded, not unbound. Change individual bindings in the game. The editor preserves the file unchanged.";
    if (info?.status === "recognized") return info.payload_bytes ?
      "Saved keybind data: " + info.payload_bytes + " bytes beyond the known header. " + note :
      "The keybind file contains the known header only. This does not establish which default bindings the game uses. " + note;
    if (info?.status === "unrecognized") return "The keybind file has an unrecognized header. " + note;
    return "No keybind file was loaded. Unknown means not decoded, not unbound. Individual bindings are available in the game.";
  }
  function group(page) {
    return JSON.stringify([page.tab, page.subtab, page.parent || page.label]);
  }
  // A child is indented only while its own parent row is the one it sits under.
  function isChildOf(page, above) {
    return !!page.parent && !!above && !above.parent && group(page) === group(above);
  }
  function groupCounts(pages) {
    // An orphaned historical child has no reachable expand control. Leave it
    // visible rather than hiding a setting that the user cannot reveal.
    const parents=new Set(pages.filter(p=>!p.parent).map(group));
    const counts=new Map();
    for (const p of pages) if (p.parent && parents.has(group(p)))
      counts.set(group(p),(counts.get(group(p)) || 0)+1);
    return counts;
  }
  const ADVANCED_ENTRY_LABELS = {
    "Keyboard & Mouse|Mouse": "Advanced Input Settings",
    "Keyboard & Mouse|Movement": "Movement Advanced Settings",
    "Keyboard & Mouse|Combat": "Combat Advanced Settings",
    "Controller|Aiming": "Aiming Advanced Settings",
    "Controller|Movement": "Movement Advanced Settings",
    "Controller|Combat": "Combat Advanced Settings",
    "Graphics|Quality": "Advanced Quality Settings"
  };
  // Pages whose advanced settings span sections: the bar goes in the section the page is named for.
  const ADVANCED_HOME = {"Keyboard & Mouse|Keybinds": "Keybinds", "Keyboard & Mouse|Movement": "Movement Behaviors",
    "Keyboard & Mouse|Combat": "Combat Behaviors", "Controller|Movement": "Movement Behaviors",
    "Controller|Combat": "Combat Behaviors", "Graphics|Quality": "Global Quality", "Audio|Audio": "Volumes",
    "Audio|Voice Chat": "Voice Chat", "Interface|Gameplay HUD": "HUD", "Account & Network|": "Notification Alerts"};
  // These stay indented under Custom Frame Rate Limit on Display, not on a Display Advanced page.
  const INLINE_CHILDREN = new Set(["S207", "S208", "S209"]);
  const isMotionRow = page => /^Motion Sensor Function/.test(page.section || "");
  // The section heading a row is listed under. "More" and "Advanced" name the game's advanced page, not a section.
  function homeSection(page) {
    if (page.tab === "Keyboard & Mouse" && page.subtab === "Movement" && page.section === "Move") return "Movement Behaviors";
    return (page.section || "").replace(/ \/ (More|Advanced)$/, "");
  }
  // The Advanced view a row is listed in, or "" for its normal page.
  function advancedViewOf(page) {
    return !isAdvancedRow(page) ? "" : isMotionRow(page) ? "motion" : "advanced";
  }
  function advancedEntryPage(tab, sub, view = "advanced") {
    const key = tab + "|" + sub, motion = view === "motion";
    return {rid: "ADV-" + key.replace(/\W+/g, "-") + (motion ? "-motion" : ""), tab, subtab: sub, section: "", parent: "",
      label: motion ? "Motion Sensor Function Advanced Settings" :
        ADVANCED_ENTRY_LABELS[key] || ((sub || tab) + " Advanced Settings"), ids: [], variants: 0,
      evidence: "none", role: "advancedEntry", view,
      note: "Opens the advanced settings for " + (motion ? "Motion Sensor Function" : sub || tab) + "."};
  }
  // Motion Sensor Function has its own Advanced page, opened from its own bar.
  function withAdvancedEntries(pages) {
    const out = [...pages], seen = new Set();
    for (const p of pages) {
      const key = p.tab + "\0" + p.subtab;
      if (seen.has(key) || !subtabHasAdvanced(pages, p.tab, p.subtab)) continue;
      seen.add(key);
      const own = pages.filter(q => q.tab === p.tab && q.subtab === p.subtab).map(advancedViewOf);
      // Each bar closes the section it belongs to: the one its settings come from. A page whose
      // settings span several sections uses the named home for that page.
      const own_ = pages.filter(q => q.tab === p.tab && q.subtab === p.subtab);
      const place = (entry, view) => {
        const sections = new Set(own_.filter(q => advancedViewOf(q) === view).map(q =>
          homeSection(q.parent && own_.find(r => !r.parent && r.label === q.parent) || q)));
        const home = sections.size === 1 ? [...sections][0] : ADVANCED_HOME[p.tab + "|" + p.subtab];
        // After the last row of that section's first run. Advanced rows are not listed there and do not end it.
        let last = -1;
        for (let i = 0; home && i < out.length; i++) {
          const q = out[i];
          if (q.tab !== p.tab || q.subtab !== p.subtab || advancedViewOf(q)) continue;
          if (homeSection(q) === home) last = i; else if (last >= 0) break;
        }
        if (last < 0) out.push(entry); else out.splice(last + 1, 0, entry);
      };
      if (own.includes("advanced")) place(advancedEntryPage(p.tab, p.subtab), "advanced");
      if (own.includes("motion")) place(advancedEntryPage(p.tab, p.subtab, "motion"), "motion");
    }
    return out;
  }
  // Rows that open an advanced page in the game. Here the Advanced bar does that, so they are not listed.
  const ADVANCED_LINKS = new Set(("S028 S051-more S066-vehicle S080 S088 S123 S142 S160-more S184 S194 S224-more " +
    "KB-movement-more KB-combat-more KB-vehicle-more KB-overlay-more KB-ping-more KB-menu-more").split(" "));
  // Placement follows the menu hierarchy, never the wording of a label: settings nested under another
  // setting, sections of an advanced page, and rows the captured layout puts behind an advanced row.
  function isAdvancedRow(page) {
    if (page.role === "advancedEntry" || INLINE_CHILDREN.has(page.rid)) return false;
    return !!(page.parent || page.advanced) || /(\/ (More|Advanced)|• Advanced)$/.test(page.section || "");
  }
  function subtabHasAdvanced(pages, tab, sub) {
    return pages.some(p => p.tab === tab && p.subtab === sub && isAdvancedRow(p));
  }
  // The rows that children actually follow. Another row with the same label is not their parent.
  function groupHeads(pages) {
    const roots = new Map(), heads = new Set();
    for (const p of pages) {
      const key = group(p);
      if (!p.parent) roots.set(key, p);
      else if (roots.has(key)) heads.add(roots.get(key));
    }
    return heads;
  }
  // On Advanced, a parent that is set on the normal page, or holds no value, only names its group.
  function isGroupHeading(page, view, heads) {
    return view !== "main" && heads.has(page) && (page.role === "header" || !isAdvancedRow(page));
  }
  // Each setting is on the normal page or on one Advanced page, never both.
  function hiddenBySectionView(page, view, heads) {
    if (page.role === "advancedEntry") return view !== "main";
    if (ADVANCED_LINKS.has(page.rid)) return true;
    // A header with nothing listed under it would only point at another Advanced page.
    if (view !== "main") return !!advancedViewOf(page) && advancedViewOf(page) !== view ||
      !heads.has(page) && (!isAdvancedRow(page) || page.role === "header" && !page.ids?.length);
    return isAdvancedRow(page) || (page.role === "header" && heads.has(page));
  }
  function sectionChrome({query, filterActive, tab, sub, view, sectionTabsActive}) {
    const browse = !query && !filterActive;
    const advanced = browse && sectionTabsActive && view !== "main";
    const sectionLabel = view === "motion" ? "Motion Sensor Function" : sub || tab || "Settings";
    let title = tab;
    if (query) title = "Search results";
    else if (filterActive) title = "Filtered settings";
    else if (advanced) title = sectionLabel + " Advanced";
    return {advanced, sectionLabel, title, close: advanced};
  }
  function subsRowHidden({showCount, subCount}) {
    return !!showCount || subCount < 2;
  }
  // Experimental is the user's own list of settings they are trying. A pin only bookmarks a setting.
  // It never changes write access, and it is unrelated to which records need experimental edits.
  function pinKey(page, id) {
    return id || page?.ids?.[0] || "";
  }
  function isPinned(pins, page, id) {
    return [id, ...(page?.ids || [])].some(key => key && pins.includes(key));
  }
  // A removal is remembered only for a seeded setting. Dropping the user's own star just ends it.
  function star(stars, ids, on) {
    const others = list => list.filter(id => !ids.includes(id));
    return {...stars, added:[...others(stars.added), ...(on ? ids : [])],
      removed:[...others(stars.removed), ...(on ? [] : ids.filter(id => stars.seeds.includes(id)))]};
  }
  // Each pin shows the row from its home page. Earlier catalogs win, so visible rows keep their labels.
  function pinnedPages(pins, tab, catalogs) {
    const sections = new Map(), seen = new Set();
    let missing = 0;
    const find = test => {
      for (const list of catalogs) {
        const page = list.find(test);
        if (page) return page;
      }
    };
    for (const key of pins) {
      const has = p => p.ids.includes(key);
      const page = find(p => has(p) && !blocked(p) && p.tab !== "Quick Settings" && p.evidence !== "raw") ||
        find(p => has(p) && !blocked(p) && p.evidence !== "raw") || find(has);
      if (!page) { missing++; continue; }
      const same = [page.rid, page.tab, page.ids.join("|")].join("\0");
      if (seen.has(same)) continue;
      seen.add(same);
      const home = page.evidence === "raw" ? "Exact records" : page.tab === "Quick Settings" ? page.section : page.tab;
      if (!sections.has(home)) sections.set(home, []);
      sections.get(home).push({...page, tab, subtab:"", section:home, pin:key});
    }
    return {pages:[...sections.values()].flat(), missing};
  }
  function percent(job) {
    const step = Number(job?.step), total = Number(job?.total);
    if (!(total > 0) || !Number.isFinite(step)) return 0;
    return Math.floor(Math.min(1, Math.max(0, step / total)) * 100);
  }
  // Swap panel data comes from one build. Nothing but a new build replaces it.
  function panel(answer, live) {
    const players = answer.players || null, mode = live?.mode || "zip";
    const reason = mode !== "live" ? "This session was opened from a ZIP, so there is no active config to replace. " +
      "Start the editor in live mode to swap." : !players ? "This build has no generated players folder." :
      !live.can_swap ? "Swap is unavailable for this session." : "";
    return {trial:answer.trial, players, changes_txt:answer.changes_txt || null, stores:answer.stores,
      changes:answer.changes || [], live:live?.players || null, mode, can_swap:!reason,
      game_flags:Math.max(0, Number(live?.game_flags) || 0), reason};
  }
  // Account IDs are not recognizable, so a bare number is never the primary label.
  function accountName(label, id) {
    const text = String(label || "").trim();
    return text && !/^\d+$/.test(text) ? text : id != null || text ? "Account ending " + String(text || id).slice(-4) : "";
  }
  function account(live) {
    if (live?.mode !== "live") return {label:"", canSwitch:false};
    const accounts = Array.isArray(live.accounts) ? live.accounts : [];
    const chosen = accounts.find(a => a.selected);
    return {label:accountName(live.account_label || chosen?.label, live.account ?? chosen?.id) || "Live settings",
      canSwitch:accounts.length > 1};
  }
  function switchPrompt(drafts) {
    return drafts > 0 ? "Switching account discards your " + drafts + " draft change" + (drafts === 1 ? "" : "s") : null;
  }
  function localNote(c) {
    const gpu = {nvidia:"NVIDIA", amd:"AMD", intel:"Intel"}[c.vendor];
    const why = typeof c.why === "string" && c.why ? sentence(c.why.charAt(0).toUpperCase() + c.why.slice(1)) + " " : "";
    if (c.local === "game") return why + "Written by the game. Imports keep your value.";
    if (c.local === "player") return why + "Belongs to this player. Imports from another player keep your value.";
    return gpu ? gpu + " GPU feature. Imports from another PC apply it only on an " + gpu + " GPU." :
      c.vendor ? "Some choices need a GPU vendor. Imports from another PC apply them only on that vendor's GPU." :
      "Belongs to this PC. Imports from another PC keep your value.";
  }
  // What an import leaves alone, as [heading, text] rows. Names only, never the other config's values.
  function importNotes(result) {
    const list = (title, names) => Array.isArray(names) && names.length ?
      [[title + " (" + names.length + ")", names.join(", ")]] : [];
    const other = Math.max(0, Number(result?.other) || 0), match = result?.match;
    const held = (same, who, names, extra) => same ? "Same " + who + " — nothing held back" :
      "Different " + who + " — " + (Array.isArray(names) && names.length ? "kept " + names.length + " setting" +
        (names.length === 1 ? "" : "s") + " for this " + who + extra + ": " + names.join(", ") : "nothing held back");
    const gpu = {nvidia:"NVIDIA", amd:"AMD", intel:"Intel"}[match?.vendor];
    return [...(match ? [["This PC", held(match.pc, "PC", result?.held?.system, gpu ? " (" + gpu + " GPU)" : "")],
        ["This player", held(match.player, "player", result?.held?.player, "")]] : []),
      ...list("Kept: hardware, account and game-written values", result?.protected),
      ...list("Skipped, not usable in your config", result?.skipped),
      ...(other ? [["Not imported (" + other + ")", "Other records and files the editor does not import, such as " +
        "account data and keybinds. Yours stay as they are."]] : [])];
  }
  // Views: loading, choose, error, editing, confirmSwitch, building, swapPanel, verifying (over swapPanel),
  // swapping, swapped, closed. Unknown events return the same object.
  function flow() {
    return {view:"loading", job:null, choices:null, error:null, panel:null, notice:null,
      report:null, result:null, stopped:false, note:null};
  }
  const sentence = text => {
    const t = String(text).trim();
    return /[.!?]$/.test(t) ? t : t + ".";
  };
  function next(s, e) {
    const go = (view, extra) => ({...s, view, notice:null, ...extra});
    const fresh = e.type === "job" && (!s.job || e.job?.id == null || String(e.job.id) === String(s.job.id));
    const status = fresh ? e.job.status : null;
    switch (s.view + ":" + e.type) {
      case "loading:started": case "verifying:started": case "swapping:started":
        return {...s, job:{id:e.id, status:"running", step:0, total:0, label:""}};
      case "loading:job":
        if (!fresh) return s;
        if (status === "choose") return go("choose", {job:e.job, choices:e.job.choices || []});
        if (status === "error") return go("error", {job:e.job, error:e.job.error || "Settings could not be retrieved."});
        return {...s, job:e.job};
      case "loading:loaded":
        return go("editing", {job:null, choices:null, error:null});
      case "loading:failed":
        return go("error", {error:e.error});
      case "choose:account":
        return go("loading", {job:null, choices:null});
      case "error:retry":
        return go("loading", {job:null, error:null});
      case "editing:switch":
        return e.drafts > 0 ? go("confirmSwitch") : go("loading", {job:null, error:null});
      case "confirmSwitch:confirm":
        return go("loading", {job:null, error:null});
      case "confirmSwitch:cancel":
        return go("editing");
      case "editing:build":
        return go("building", {error:null});
      case "building:built":
        return go("swapPanel", {panel:e.panel, report:null, result:null});
      case "building:failed":
        return go("editing", {error:e.error});
      case "swapPanel:view":
        return {...s, notice:{text:"Opening the generated players folder…", tone:""}};
      case "swapPanel:opened":
        return {...s, notice:e.error ? {text:e.error, tone:"bad"} : {text:"Opened in File Explorer", tone:"ok"}};
      case "swapPanel:verify":
        return go("verifying", {job:null, report:null});
      case "verifying:job":
        if (!fresh || status === "running") return fresh ? {...s, job:e.job} : s;
        if (status === "done") return {...s, job:e.job, report:e.job.result || {ok:false, checks:[]}};
        return {...s, job:e.job, report:{ok:false, checks:[], error:e.job.error || "Verification stopped."}};
      case "verifying:failed":
        return {...s, report:{ok:false, checks:[], error:e.error}};
      case "verifying:close":
        return s.report ? go("swapPanel", {job:null, report:null}) : s;
      case "swapPanel:swap":
        return s.panel?.can_swap ? go("swapping", {job:null}) : s;
      case "swapping:job":
        if (!fresh || status === "running") return fresh ? {...s, job:e.job} : s;
        if (status === "done") return go("swapped", {job:null, result:e.job.result || {}});
        {
          // "Swap failed: …" errors already say whether the previous config was restored.
          const error = sentence(e.job.error || "Unknown error");
          return go("swapPanel", {job:null, notice:{text:"Swap did not complete. " + error +
            (/^Swap failed:/.test(error) ? "" : " The active players folder is unchanged."), tone:"bad"}});
        }
      case "swapping:failed":
        return go("swapPanel", {job:null, notice:{text:s.job ? "Lost contact with the editor during the swap. " +
          sentence(e.error) + " Check its console window before retrying." : "Swap did not start. " + sentence(e.error),
          tone:"bad"}});
      case "swapPanel:back":
        return go("editing", {panel:null});
      case "swapped:back":
        return go("loading", {job:null, panel:null, result:null});
      case "swapped:close": case "error:close":
        return go("closed", {job:null, stopped:false, note:null});
      case "closed:stopped":
        return {...s, stopped:true, note:e.note || null};
      default:
        return s;
    }
  }
  function busy(s) {
    return ["loading", "building", "swapping"].includes(s.view) || (s.view === "verifying" && !s.report) ||
      (s.view === "closed" && !s.stopped);
  }
  const table = Array.from({length:256}, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function crc32(bytes) {
    let c = ~0;
    for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  // Stored (uncompressed) ZIP parts for a chosen folder: [[relative path, Uint8Array]].
  const SHARE_TAB_ORDER = ["Keyboard & Mouse", "Controller", "Graphics", "Audio", "Interface", "Account & Network"];
  const ACCOUNT_SHARE_TAB = "Account & Network";
  function interfaceShareSubtab(page) {
    const section = page.section || "";
    if (section.startsWith("HUD") || section === "Crosshairs" || section === "Motion Reduction") return "Gameplay HUD";
    if (section.startsWith("Subtitles") || section.includes("Readability") || section.includes("High Contrast")) {
      return "Readability";
    }
    return "Global";
  }
  function audioShareSubtab(page) {
    const section = page.section || "";
    if (page.subtab === "Voice Chat" || section === "Voice Chat" || section === "Microphone") return "Voice Chat";
    return "Audio";
  }
  function octoberShareSubtab(tab, section) {
    const text = section || "";
    if (tab === "Keyboard & Mouse") {
      if (text.includes("Mouse")) return "Mouse";
      if (text.includes("Keybind")) return "Keybinds";
      if (text.includes("Combat") || text.includes("Overlay")) return "Combat";
      return "Movement";
    }
    if (tab === "Controller") {
      if (text.includes("Motion") || text === "Aiming") return "Aiming";
      if (text.includes("Combat") || text.includes("Overlay")) return "Combat";
      if (text.includes("Movement") || text === "Other") return "Movement";
      return "Controller";
    }
    if (tab === "Graphics") {
      if (["View", "FOV", "Camera", "Accessib"].some(word => text.includes(word))) return "View";
      if (text.includes("Quality")) return "Quality";
      return "Display";
    }
    return "";
  }
  function shareCategoryKey(page) {
    const tab = page.tab;
    if (!tab || tab === "Quick Settings" || tab === "Experimental" || !SHARE_TAB_ORDER.includes(tab)) return "";
    if (tab === ACCOUNT_SHARE_TAB) return ACCOUNT_SHARE_TAB;
    let sub = page.subtab || "";
    if (sub === "October menu") {
      if (tab === "Interface") sub = interfaceShareSubtab(page);
      else if (tab === "Audio") sub = audioShareSubtab(page);
      else sub = octoberShareSubtab(tab, page.section || "");
    } else if (tab === "Interface") sub = interfaceShareSubtab(page);
    else if (tab === "Audio") sub = audioShareSubtab(page);
    if (!sub) return tab;
    return tab + "|" + sub;
  }
  function settingShareCategories(id, pages, extras, controls) {
    const list = [...(pages || []), ...(extras || [])].filter(page => page.ids?.includes(id));
    const homes = list.filter(page => page.tab !== "Quick Settings");
    const primary = homes.filter(page => page.subtab !== "October menu");
    const tags = new Set();
    for (const page of primary.length ? primary : homes.length ? homes : list) {
      const key = shareCategoryKey(page);
      if (key) tags.add(key);
    }
    return tags;
  }
  function zip(entries) {
    const encode = new TextEncoder(), parts = [], central = [];
    let offset = 0;
    for (const [path, data] of entries) {
      const name = encode.encode(path), crc = crc32(data);
      const local = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
      for (const [view, at] of [[local, 4], [entry, 6]]) {
        view.setUint16(at, 20, true);
        view.setUint16(at + 2, 0x800, true);
        view.setUint16(at + 8, 0x21, true);
        view.setUint32(at + 10, crc, true);
        view.setUint32(at + 14, data.length, true);
        view.setUint32(at + 18, data.length, true);
        view.setUint16(at + 22, name.length, true);
      }
      local.setUint32(0, 0x04034b50, true);
      entry.setUint32(0, 0x02014b50, true);
      entry.setUint16(4, 20, true);
      entry.setUint32(42, offset, true);
      parts.push(local, name, data);
      central.push(entry, name);
      offset += 30 + name.length + data.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, entries.length, true);
    end.setUint16(10, entries.length, true);
    end.setUint32(12, central.reduce((n, p) => n + p.byteLength, 0), true);
    end.setUint32(16, offset, true);
    return [...parts, ...central, end];
  }
  return {blocked, request, search, pageMatchesQuery, createFilters, cloneFilters, toggleFilter, toggleCategory,
    dropTechnicalFilters, clearFilters, TAGS, TAG_FILTERS, tagsOf, coversHidden,
    activeFilterCount, filterChipLabel, FILTER_LABELS, STATUS_LABELS, searchContext, matchesFilters, composeRows,
    categoryOptions, normalFilterOptions, developerFilterOptions, rowIdentity, dedupeRows, visible, present, quick,
    keybindNote, group, isChildOf, groupCounts, isAdvancedRow, subtabHasAdvanced, groupHeads,
    isGroupHeading, hiddenBySectionView, sectionChrome, subsRowHidden, withAdvancedEntries, advancedViewOf, homeSection, pinKey, isPinned, star,
    pinnedPages, percent,
    panel, accountName, account, switchPrompt, importNotes,
    localNote, flow, next, busy, crc32, zip,
    shareCategoryKey, settingShareCategories, SHARE_TAB_ORDER};
})();
if (typeof module !== "undefined") module.exports = MenuState;
