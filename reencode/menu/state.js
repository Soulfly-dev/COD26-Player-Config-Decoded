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
      if (c?.access === "EDIT" && c.incoming && c.incoming.record && value === c.incoming.value) {
        choices[id] = c.incoming.record;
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
  function search(query, pages, raw) {
    const seen = new Set(), matched = new Set();
    const results = pages.filter(p => {
      if (!p.label.toLowerCase().includes(query)) return false;
      const key = [p.label, p.evidence, ...p.ids].join("|");
      if (!p.ids.length) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      if (!blocked(p)) for (const id of p.ids) matched.add(id);
      return true;
    });
    return results.concat(raw.filter(p => !matched.has(p.ids[0]) && p.terms.includes(query)));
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
  function visible(pages, extras, developer, expanded, controls = {}) {
    if (!expanded && developer) return pages;
    const byAnchor = new Map();
    const currentMenuNames = new Set(["GyroBehaviorWeapon","GyroBehaviorWeaponSensitivityHip",
      "GyroBehaviorWeaponSensitivityADS","GyroTurretVehicleEnabled",...Object.keys(mouseNames),...Object.keys(graphicsNames)]);
    for (const p of expanded ? extras : extras.filter(p => p.standard ||
      (!developer && (["O047","O060"].includes(p.rid) ||
        (p.evidence==="suggested" && currentMenuNames.has(controls[p.ids[0]]?.name)))))) {
      if (!byAnchor.has(p.after)) byAnchor.set(p.after,[]);
      byAnchor.get(p.after).push(p);
    }
    return pages.filter(p => p.rid.startsWith("S")).flatMap(p => [p,...(byAnchor.get(p.rid) || [])]);
  }
  // Presentation only. Keep the canonical menu IDs, exact selectors and writer rules intact.
  // Current in-game captures supersede the older registry's layout, not its stored-value evidence.
  function present(pages, controls) {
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
    move("O016",{label:zoom});
    move("O021",{label:"Motion Sensor Function ADS Sens. Multiplier (8x-9x Zoom)"});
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
      named.get("GyroTurretVehicleEnabled")].filter(Boolean);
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
    return presentGraphics(presentKeyboard(presentMouse(controllerPages,controls),controls),controls);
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
      ...mousePages.filter(p=>!used.has(p.rid))
    ].filter(Boolean);
    let shown=false;
    return pages.flatMap(p=>{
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
      ...["S053","S055","S056","S057"].map(r=>row(r,{section:moveMore})),
      row("O073",{section:moveMore,parent:"Slide/Dive Behavior"}),
      ...["S058","S059","S061"].map(r=>row(r,{section:moveMore})),
      row("O071",{section:moveMore,label:"Combat Roll Behavior"}),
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
      ...["S217","S218","S219"].map(r=>row(r,{section:advanced})),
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
  function quick(pages, all, favorites) {
    if (!favorites?.some(list => list.occupied)) return pages;
    const defaults = pages.filter(p => p.tab === "Quick Settings").map(p=>({...p,subtab:"Shortcuts"}));
    const normal = pages.filter(p => p.tab !== "Quick Settings");
    const saved = favorites.filter(list=>list.occupied).flatMap(list => {
      const controller=list.label.endsWith("Controller");
      const sections=new Map();
      for (const id of list.ids) {
        const candidates=[...normal,...all].filter(p=>!blocked(p) && p.ids.includes(id));
        const source=candidates.find(p=>p.tab===(controller ? "Controller" : "Keyboard & Mouse")) ||
          candidates.find(p=>p.tab!=="Quick Settings") || candidates[0];
        if (!source) continue;
        const section=source.tab==="Quick Settings" ? source.section : source.tab;
        if (!sections.has(section)) sections.set(section,[]);
        sections.get(section).push({...source,tab:"Quick Settings",subtab:list.label,section,parent:"",
          ids:[id],variants:1, label:source.rid==="O002" ? "Controller Vibration (Handheld)" : source.label});
      }
      return [...sections.values()].flat();
    });
    return [...saved,...defaults,...normal];
  }
  function keybindNote(info) {
    const note="Change individual key bindings in the game. The editor preserves the file and does not decode the binding payload.";
    if (info?.status === "recognized") return info.payload_bytes ?
      "Saved keybind data: " + info.payload_bytes + " bytes beyond the known header. " + note :
      "The keybind file contains the known header only. This does not establish which default bindings the game uses. " + note;
    if (info?.status === "unrecognized") return "The keybind file has an unrecognized header. " + note;
    return "No keybind file was loaded. Individual bindings are available in the game.";
  }
  function group(page) {
    return JSON.stringify([page.tab, page.subtab, page.parent || page.label]);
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
  return {blocked, request, search, visible, present, quick, keybindNote, group, percent, panel, accountName, account, switchPrompt, importNotes, localNote,
    flow, next, busy, crc32, zip};
})();
if (typeof module !== "undefined") module.exports = MenuState;
