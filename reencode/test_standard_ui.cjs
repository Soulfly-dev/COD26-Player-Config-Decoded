"use strict";
// Optional. Run with node test_standard_ui.cjs from reencode.
const assert = require("node:assert/strict");
const Display = require("./menu/display.js");
const field = (rid, kind, v) => Display.format({rid},{kind},v);
const labels = (rid, kind, map) => {
  for (const [v,label] of Object.entries(map)) assert.equal(field(rid,kind,v),label,rid+" "+v);
};

labels("S097","string",{thumbstick_default:"Default", thumbstick_southpaw:"Southpaw", thumbstick_legacy:"Legacy",
  thumbstick_legacysouthpaw:"Legacy Southpaw", thumbstick_southpaw_ns:"Southpaw No Swap",
  thumbstick_legacysouthpaw_ns:"Legacy Southpaw No Swap"});
for (const rid of ["S033","S143"]) labels(rid,"string",{none:"Off", sprint:"On", super_sprint:"Tactical Sprint Assist"});
for (const rid of ["S049","S160"]) labels(rid,"string",{disabled:"Off", safe_jump:"Free Fall"});
for (const rid of ["S055","S165"]) labels(rid,"string",{jump:"On"});
labels("S165","string",{none:"Off"});
for (const rid of ["S001","S187"]) labels(rid,"string",{off:"Off", instant:"Instant", medium:"Short Delay"});
assert.notEqual(field("S055","string","none"),"Off");
labels("S045","string",{toggle:"Toggle", goto:"Go To"});
labels("S151","string",{extra_tight:"Tight", loose:"Loose"});
labels("S058","string",{single_tap_sprint:"Single Tap Sprint", single_tap_run:"Single Tap Run"});
labels("S166","string",{single_tap_sprint:"Single Tap Sprint", double_tap:"Double Tap"});
labels("S254","string",{wide:"Wide", narrow:"Narrow", default:"Default"});
labels("S263","string",{off:"1st Person", infill_only:"3rd Person (Infill Only)"});
labels("S141","string",{disabled:"Off", ads_or_offhand:"Camera ADS/Equipment"});
labels("S339","string",{small:"Default", large:"Larger"});
for (const rid of ["S292","S308"]) labels(rid,"i32",{"0":"Default","1":"Larger"});
labels("S191","string",{none:"Off", instance:"Instant"});
for (const rid of ["S037","S171"]) labels(rid,"string",{double_tap:"Double Tap", hold:"Hold"});
labels("S068","string",{always:"Always Enabled"});
labels("S074","string",{disabled:"On Toggle"});
labels("S180","string",{tap_all:"Apply All", tap_single:"Apply One"});
labels("S230","enum",{"Low Quality":"Low", "Medium Quality":"Normal", "High Quality":"High"});
labels("S264","text",{"":"Home Theater", headphones_rex:"Headphones"});
assert.notEqual(field("S264","text","headphones_cer"),"Headphones");
labels("S316","string",{style:"Square", none:"Round"});
labels("S317","string",{none:"On", rotation_disabled:"Off"});
labels("S320","bool",{false:"Off", true:"On"});
labels("S328","bool",{false:"Off", true:"On"});
labels("S075","bool",{false:"Press", true:"Hold"});
labels("O077","bool",{false:"Hold", true:"Toggle"});
labels("S185","bool",{false:"Hold", true:"Toggle"});
labels("S084","bool",{false:"Hold", true:"Toggle"});
labels("S078","i32",{0:"Toggle", 1:"Hold"});
labels("S332","i32",{0:"Off", 1:"On"});
labels("S349","i32",{0:"Off", 1:"On"});
labels("S266","i32",{0:"Windows Default", 2:"Stereo", 6:"5.1 Surround", 16:"16 Channels"});
for (const rid of ["S258","S259"]) {
  labels(rid,"f32",{"1":"Default (100%)", "0.75":"Moderate (75%)", "0.5":"Low (50%)", "0.25":"Minimal (25%)"});
  assert.deepEqual(Object.keys(Display.choices({rid})),["1","0.75","0.5","0.25"]);
}
labels("S031","i32",{0:"Default"});
labels("S105","f32",{"0.5":"50"});
labels("S347","string",{"Text chat completly enabled":"Enabled"});
labels("S327","i32",{0:"Fade after 10 seconds", 1:"Never Disappear"});
// Pending rows keep plain values. No label order is assumed.
labels("S252","f32",{"1":"1"});
labels("S093","i32",{"100":"Short","250":"Moderate","500":"500"});
labels("S196","i32",{"1000":"Longest","250":"Moderate","100":"Short"});
labels("S197","i32",{"200":"Short","350":"Moderate","1000":"1000"});
labels("S092","i32",{"1000":"1000","350":"350"});
assert.equal(field("S093","string","short"),"Short");
assert.equal(field("S196","string","longest"),"Longest");
assert.equal(field("S093","string","default"),"Default");
assert.equal(field("S196","string","default"),"Default");
assert.equal(field("S196","string","short"),"Short");
assert.equal(field("S093","i32","250"),"Moderate");
assert.equal(field("S196","i32","250"),"Moderate");
assert.equal(field("S197","i32","350"),"Moderate");
assert.notEqual(field("S093","string","default"),"Moderate");
labels("S310","f32",{"1":"Default","1.4":"Largest","1.2":"1.2","1.38":"1.38"});
console.log("Passed MW4 choice labels and proven token subsets");

assert.deepEqual(Object.keys(Display.choices({rid:"S266"})),["0","2","4","6","8","16"]);
assert.deepEqual(Display.bounds({rid:"S225"}),[50,100]);
assert.deepEqual(Display.bounds({rid:"S217"}),[50,200]);
assert.deepEqual(Display.bounds({rid:"S002"}),[0,500]);
assert.equal(field("S002","i32","500"),"500");
assert.equal(field("S002","i32","0"),"0");
assert.equal(Display.bounds({rid:"S014"}),undefined);
assert.equal(Display.choices({rid:"S014"}),undefined);
const download = (v) => field("S238","word32",v);
const gb = (shown) => Number(String(shown).replace(/[^\d.]/g,""));
assert.equal(gb(download("1024")), 1);
assert.equal(gb(download("65536")), 64);
assert.deepEqual(Object.keys(Display.choices({rid:"S238"})),["1024","65536"]);
assert.notEqual(download("1024"), "1024");
assert.notEqual(download("65536"), "65536");
const downloadScale = Display.scale({rid:"S238"},{kind:"word32", name:"HTTPStreamLimitMBytes"});
if (downloadScale !== 1) assert.equal(downloadScale, 1/1024);
console.log("Passed MW4 slider limits and listed numeric choices");

for (const role of ["header","action","preset","account","keybind","device","pending","offmenu"]) {
  const [chip,detail] = Display.roles[role];
  assert.ok(chip && chip.length <= 16 && detail.endsWith("."),role);
}
assert.equal(Display.roles.offmenu[0],"Not in game menu");
assert.doesNotMatch(Display.roles.offmenu[1],/read-only|removed/i);
assert.match(require("./menu/state.js").TAGS.risky.meaning,/another PC or player/);
assert.equal(Display.roles.pending[0],"Pending");
const controls = {
  a:{name:"HDRMinLum",file:"g.cod26.1.0.l.txt",key:"HDRMinLum@0"},
  b:{name:"DxrMode",file:"s.1.0.cod26.txt",key:"DxrMode@1"},
  c:{name:"MinimapStyleBR",file:"g.cod26.1.0.b",key:"F9E81DF9@0"},
  d:{name:"SoundInputDevice",file:"s.1.0.cod26.txt",key:"SoundInputDevice@0"}};
const page = {ids:Object.keys(controls)};
assert.deepEqual(page.ids.map(id => Display.variant(page,id,controls)),
  ["Minimum Luminance","Quality","Warzone","Selected device"]);
console.log("Passed MW4 roles and variant names");

// Current capture corrects navigation only; separate Mount Exit rows use exact selectors.
{
  const MenuState=require("./menu/state.js");
  const row=(rid,subtab,section,label,ids=[],parent="")=>({
    rid,tab:"Controller",subtab,section,label,ids,parent,variants:ids.length,evidence:ids.length?"name":"none"
  });
  const controls={move:{key:"28B0BF82@0"},view:{key:"3704E632@0"},weapon:{
    name:"GyroBehaviorWeaponSensitivityHip",access:"READ ONLY"},mouse:{key:"MouseAcceleration@1"}};
  const rows=[
    row("S114","Aiming","Aiming","Sensitivity Multiplier"),
    row("S122","Aiming","Aiming","Look Inversion (On Foot)"),
    row("S123","Aiming","Aiming","Aiming Advanced Settings"),
    row("S124","Aiming","Aiming / More","Look Inversion"),
    row("S128","Aiming","Aiming / More","ADS Transition Timing"),
    row("S142","Aiming","Motion Sensor","Motion Sensor Advanced Settings"),
    row("S143","Movement","Intelligent Movement","Sprint Assist"),
    row("S155","Movement","Movement Behaviors","Slide/Dive Behavior"),
    row("S160","Movement","Movement Behaviors","Parachute Automatic Behavior"),
    row("S161","Movement","Movement Behaviors","Mantle Cancels Reload"),
    row("S162","Movement","Movement Behaviors / More","Sprint/Tactical Sprint Behavior"),
    row("S174","Combat","Combat Behaviors","Aim Down Sight Behavior"),
    row("S187","Combat","Combat Behaviors / More","Weapon Mount Exit",["move","view"]),
    {...row("H1","Aiming","Motion Sensor • Advanced","Old label",["weapon"]),extra:true},
    row("S189","Combat","Combat Behaviors / More","Tac-Sprint Cancels Reload"),
  ];
  const shown=MenuState.present(rows,controls);
  assert.equal(shown[0].rid,"S174");
  assert.ok(shown.findIndex(p=>p.rid==="S124")<shown.findIndex(p=>p.rid==="S122"));
  assert.equal(shown.find(p=>p.rid==="S122").parent,"Look Inversion");
  assert.ok(shown.findIndex(p=>p.rid==="S155")<shown.findIndex(p=>p.rid==="S143"));
  assert.equal(shown.find(p=>p.rid==="S161").subtab,"Combat");
  assert.deepEqual(shown.filter(p=>p.rid.startsWith("S187")).map(p=>[p.label,p.ids]),[
    ["Weapon Mount Exit (Movement)",["move"]],["Weapon Mount Exit (View)",["view"]]
  ]);
  const missing=MenuState.present(rows.map(p=>p.rid==="S187"?{...p,ids:["view"]}:p),controls);
  assert.deepEqual(missing.find(p=>p.rid==="S187").ids,[]);
  assert.deepEqual(missing.find(p=>p.rid==="S187-view").ids,["view"]);
  assert.equal(shown.find(p=>p.rid==="H1").label,"Hip Sensitivity");
  assert.equal(rows.find(p=>p.rid==="S174").subtab,"Combat");
  assert.deepEqual(rows.find(p=>p.rid==="S187").ids,["move","view"]);
  const favorites=[{label:"PC Controller",ids:["view","weapon"],occupied:3,unresolved:1}];
  const quick=MenuState.quick(shown,shown,favorites);
  assert.deepEqual(quick.filter(p=>p.tab==="Quick Settings").map(p=>[p.label,p.ids]),[
    ["Weapon Mount Exit (View)",["view"]],["Hip Sensitivity",["weapon"]]
  ]);
  assert.equal(controls.weapon.access,"READ ONLY");
  assert.equal(MenuState.quick(shown,shown,[]),shown);
}
console.log("Passed current controller navigation and read-only favorites projection");

// Mouse layout reuses exact known controls, including the six per-zoom fields.
{
  const MenuState=require("./menu/state.js");
  const controls={}, pages=[], extras=[];
  const base=(rid,label,section="Mouse",ids=[],parent="")=>({
    rid,tab:"Keyboard & Mouse",subtab:"Mouse",section,label,parent,ids,variants:ids.length,
    evidence:ids.length?"name":"none"
  });
  for (const rid of ["S015","S016","S025","S026","S027","S028"])
    pages.push(base(rid,rid==="S025"?"Look Inversion (On Foot)":rid));
  pages.push({...base("S002","Mouse Wheel Delay","Keyboard & Mouse",["wheel"]),tab:"Quick Settings",subtab:""});
  for (const rid of ["O047","O051","O059","O060"]) {
    controls[rid]={name:rid,access:"EDIT"};
    extras.push({...base(rid,rid,"Mouse • Advanced",[rid]),extra:true,after:"S028",standard:["O051","O059"].includes(rid)});
  }
  const names=["MouseGroundVehicleInvertPitch","MouseFlyingVehicleInvertPitch","ADSLowZoomSensitivity",
    "ADS2xZoomSensitivity","ADS4xZoomSensitivity","ADS6xZoomSensitivity","ADS8xZoomSensitivity",
    "ADSHighZoomSensitivity","ADSTimingSensitivity","MouseMonitorDistanceCoeff","MouseAcceleration","MouseFilter","MouseSmoothing",
    "MouseFlightHorizontalSensibility"];
  names.forEach((name,i)=>{
    controls[name]={name,access:"EDIT"};
    extras.push({...base("H"+i,name,"Mouse • Advanced",[name]),extra:true,evidence:"suggested",after:"S028"});
  });
  const shown=MenuState.present(MenuState.visible(pages,extras,false,false,controls),controls);
  const mouse=shown.filter(p=>p.tab==="Keyboard & Mouse");
  const inversion=mouse.filter(p=>p.parent==="Look Inversion");
  assert.deepEqual(inversion.map(p=>p.rid),["S025","O047","S025-ground","S025-air"]);
  const zoom=mouse.filter(p=>p.parent==="Custom Sensitivity Per Zoom");
  assert.equal(zoom.length,6);
  assert.deepEqual(zoom.map(p=>p.ids[0]),names.slice(2,8));
  assert.ok(mouse.find(p=>p.rid==="S028-timing"));
  assert.ok(mouse.find(p=>p.rid==="S028-distance"));
  assert.ok(mouse.find(p=>p.rid==="O060").note);
  assert.ok(!mouse.some(p=>p.ids.includes("MouseFlightHorizontalSensibility")));
  const expanded=MenuState.present(MenuState.visible(pages,extras,false,true,controls),controls);
  assert.ok(expanded.some(p=>p.ids.includes("MouseFlightHorizontalSensibility")));
  assert.equal(mouse.find(p=>p.rid==="S002-mouse").ids[0],"wheel");
  assert.deepEqual(Display.bounds({rid:"S002-mouse"}),Display.bounds({rid:"S002"}));
  assert.equal(Display.format({rid:"S025-air"},{kind:"bool"},"false"),"Standard");
  assert.equal(Display.format({rid:"O060"},{kind:"bool"},"true"),"true");
  assert.match(MenuState.keybindNote({status:"recognized",payload_bytes:0}),/header only/);
  assert.match(MenuState.keybindNote({status:"recognized",payload_bytes:288}),/288 bytes/);
  assert.match(MenuState.keybindNote({status:"unrecognized"}),/unrecognized header/);
}
console.log("Passed Mouse navigation and keybind envelope status");

// Current keyboard movement/combat and Graphics captures change presentation, not selectors.
{
  const MenuState=require("./menu/state.js");
  const rows=[], extras=[], controls={move:{key:"28B0BF82@0"},view:{key:"3704E632@0"}};
  const page=(rid,tab,subtab,section,label=rid,ids=[rid])=>({rid,tab,subtab,section,label,ids,
    variants:ids.length,parent:"",evidence:ids.length?"name":"none"});
  rows.push(page("S001","Quick Settings","","Keyboard & Mouse","Weapon Mount Exit",["move","view"]));
  for (const rid of ["S033","S045","S051","S052","S053","S057","S062","S068"])
    rows.push(page(rid,"Keyboard & Mouse","Movement","Movement Behaviors",rid==="S057"?"Slide/Dive Behavior":rid));
  for (const rid of ["S072","S075","S078","S079","S080","S087","S088","S093"])
    rows.push(page(rid,"Keyboard & Mouse","Combat","Combat Behaviors"));
  extras.push({...page("O073","Keyboard & Mouse","Movement","Movement Behaviors"),after:"S051",standard:true});
  const names=["DisplayMode","Monitor","GPUName","RefreshRate","Resolution","AspectRatio","SustainabilityReduceQualityIdle",
    "DLSSFrameGeneration","FSRFrameInterpolation","IntelXeFG","ShadowFilteringQuality","TerrainQuality","DLSSModelUI",
    "DofWorldDisable","DofWeaponDisable"];
  names.forEach((name,i)=>{
    controls[name]={name,access:["Monitor","GPUName","Resolution","RefreshRate"].includes(name)?"READ ONLY":"EDIT"};
    const subtab=i<7?"Display":"Quality";
    extras.push({...page("H"+i,"Graphics",subtab,subtab,name,[name]),extra:true,evidence:"suggested",after:subtab==="Display"?"S202":"S225"});
  });
  for (const rid of ["S199","S202","S203","S210","S212","S213"])
    rows.push(page(rid,"Graphics","Display","Display"));
  for (const rid of ["S216","S220","S221","S222","S223","S224","S225","S226","S234","S235","S240","S248"])
    rows.push(page(rid,"Graphics","Quality","Global Quality"));
  for (const rid of ["S250","S251","S253","S254","S255","S256","S257","S258","S259","S262","S263"])
    rows.push(page(rid,"Graphics","View","Camera"));
  const shown=MenuState.present(MenuState.visible(rows,extras,false,false,controls),controls);
  const one=rid=>shown.find(p=>p.rid===rid);
  assert.ok(shown.findIndex(p=>p.rid==="S045")<shown.findIndex(p=>p.rid==="S033"));
  assert.equal(one("S052").subtab,"Combat");
  assert.equal(one("O073").parent,"Slide/Dive Behavior");
  assert.deepEqual(one("S080-mount").ids,[]);
  assert.deepEqual(one("S001").ids,["move"]);
  assert.deepEqual(one("S001-view").ids,["view"]);
  assert.equal(one("S001").section,"Controller");
  assert.equal(one("S199-monitor").ids[0],"Monitor");
  assert.equal(controls.Monitor.access,"READ ONLY");
  assert.equal(one("S225").section,"Details & Textures");
  assert.equal(one("S221-model").parent,"Resolution Scaling Technique");
  assert.equal(one("S224").parent,"Ray Tracing");
  assert.equal(one("S255").subtab,"Quality");
  assert.equal(one("S257").section,"Post Processing Effects");
  assert.equal(one("S255-worlddof").ids[0],"DofWorldDisable");
  assert.equal(Display.format({rid:"S255-worlddof"},{kind:"bool"},"true"),"true");
  assert.equal(one("S250-enhanced").ids.length,0);
  assert.equal(rows.find(p=>p.rid==="S255").subtab,"View");
  assert.equal(rows.find(p=>p.rid==="S001").section,"Keyboard & Mouse");
}
console.log("Passed captured keyboard and Graphics navigation, device and mapping safeguards");

// Audio, Interface and Account navigation: exact records survive the new subtabs.
{
  const MenuState=require("./menu/state.js");
  const cloudId="s.1.0.cod26.txt/0/ConfigCloudStorageEnabled@0/bool";
  const rows=[],extras=[],controls={wz:{key:"F9E81DF9@0"},mp:{key:"CCEFA249@0"},
    miniFloat:{kind:"f32"},miniBool:{kind:"bool"},[cloudId]:{name:"ConfigCloudStorageEnabled",access:"READ ONLY",a:57752,b:20945}};
  const page=(rid,tab,section,ids=[rid],label=rid,parent="")=>({
    rid,tab,subtab:"",section,ids,label,parent,variants:ids.length,evidence:ids.length?"name":"none"
  });
  for (const rid of ["S264","S265","S266","S268","S269","S274","S275","S279","S280","S282","S285","S286","S296","S297"])
    rows.push(page(rid,"Audio",["S274","S275","S279"].includes(rid)?"Voice Chat":"Global"));
  rows.push(page("S287","Audio","Subtitles",["subtitles"]));
  for (const rid of ["S303","S310","S315","S317","S318","S319","S320","S322","S328","S329","S330","S331","S338","S346"])
    rows.push(page(rid,"Interface",rid==="S303"?"Subtitles":"HUD",rid==="S303"?["subtitles"]:[rid]));
  rows.push(page("S316","Interface","HUD",["mp","wz"]));
  for (const rid of ["S347","S348","S349","S350","S351","S352","S354","S357","S358","S364","S366"])
    rows.push(page(rid,"Account & Network","Privacy"));
  const names=["ImmerseSpatialAudio","ImmersePersonalization","VoiceOutputVolumeBoost","VoiceInputVolumeBoost","SubtitlesDMZ","Language"];
  names.forEach((name,i)=>{
    controls[name]={name};
    const tab=i<4?"Audio":"Interface";
    extras.push({...page("H"+i,tab,"Global",[name]),evidence:"suggested",extra:true,after:i<4?"S268":"S303"});
  });
  for (const rid of ["O092","O187","O190","O215","O216","O223","O224","O232","R316","O133"])
    extras.push({...page(rid,"Interface","HUD",rid==="O133"?["miniFloat","miniBool"]:[rid]),after:"S328",extra:true});
  const shown=MenuState.present(MenuState.visible(rows,extras,false,false,controls),controls);
  const one=rid=>shown.find(p=>p.rid===rid);
  assert.equal(one("S268").subtab,"Audio");
  assert.equal(one("S274").subtab,"Voice Chat");
  assert.equal(one("S274-boost").parent,"Voice Chat Volume");
  assert.equal(one("S285-boost").parent,"Microphone Level");
  assert.equal(one("S282").label,"Open Mic Threshold");
  assert.equal(Display.scale({rid:"S274"},{kind:"f32"}),100);
  assert.equal(Display.scale({rid:"S282"},{kind:"f32"}),1);
  assert.equal(one("S303").subtab,"Readability");
  assert.ok(!one("S287"));
  assert.equal(one("S306-dmz").parent,"Subtitles");
  assert.equal(one("O092").label,"Input Latency");
  assert.equal(one("O092").subtab,"Global");
  assert.deepEqual(one("S316").ids,["wz"]);
  assert.deepEqual(one("S316-mp").ids,["mp"]);
  assert.deepEqual(one("O133").ids,["miniBool","miniFloat"]);
  assert.equal(one("O215").parent,"Callout Messaging");
  assert.equal(one("O224").parent,"Updates & Alerts");
  assert.equal(one("S350-cloud").ids[0],cloudId);
  assert.equal(controls[cloudId].access,"READ ONLY");
  const drift=MenuState.present(MenuState.visible(rows,extras,false,false,controls),
    {...controls,[cloudId]:{...controls[cloudId],b:1}});
  assert.deepEqual(drift.find(p=>p.rid==="S350-cloud").ids,[]);
  assert.deepEqual(one("S347-2fa").ids,[]);
  assert.equal(one("S364").parent,"Notification Alerts");
  assert.equal(rows.find(p=>p.rid==="S274").subtab,"");
}
console.log("Passed Audio, Interface, and Account navigation safeguards");
assert.deepEqual(Display.choices({rid:"S274-boost"}),{"1":"1x","2":"2x","3":"3x","4":"4x"});
assert.equal(Display.format({rid:"S285-boost"},{kind:"i32"},"3"),"3x");
assert.equal(Display.format({rid:"O196"},{kind:"f32"},"1"),"100");

// Capture-derived binding actions have no record IDs or writer rights.
{
  const MenuState=require("./menu/state.js");
  const p=(rid,subtab,label,ids=[],tab="Keyboard & Mouse")=>({rid,tab,subtab,section:subtab,label,
    ids,variants:ids.length,evidence:ids.length?"name":"none",parent:""});
  const os="s.1.0.cod26.txt/0/UseOSCursors@1/bool", constrain="s.1.0.cod26.txt/0/ConstrainMouse@1/bool";
  const controls={
    [os]:{name:"UseOSCursors",a:17649,b:48403,access:"EDIT"},
    [constrain]:{name:"ConstrainMouse",a:17649,b:48403,access:"EDIT"},
    preset:{name:"KeybindsPreset",access:"READ ONLY"},
    sys:{name:"DisableWinKey",access:"EDIT"}
  };
  const pages=[p("S028","Mouse","Mouse Advanced Settings"),
    p("S029","Keybinds","Binding Preview"),p("S030","Keybinds","Unbound Actions"),
    p("S031","Keybinds","Keybinds Preset",["preset"]),p("S032","Keybinds","System Key Behavior",["sys"]),
    p("S201","Display","Constrain Mouse to Game Window",[constrain],"Graphics")];
  const shown=MenuState.present(pages,controls);
  const keys=shown.filter(p=>p.subtab==="Keybinds");
  const actions=keys.filter(p=>p.keybindSlots);
  assert.equal(actions.length,157);
  assert.equal(new Set(keys.map(p=>p.rid)).size,keys.length);
  assert.deepEqual(keys.slice(0,4).map(p=>p.rid),["S029","S030","S031","S032"]);
  assert.deepEqual(keys[2].ids,["preset"]);
  assert.deepEqual(keys[3].ids,["sys"]);
  assert.ok(actions.every(p=>p.role==="keybind" && MenuState.blocked(p) && p.variants===0 && p.ids.length===0));
  assert.ok(actions.filter(p=>p.label==="Move Forward").length===3);
  assert.ok(actions.filter(p=>p.label==="Night Vision Goggles").length===2);
  assert.equal(actions.find(p=>p.rid==="KB-overlay-text-chat-match-channel").parent,"Text Chat (Last Used Chat Channel)");
  assert.equal(actions.at(-1).label,"Menu Action 10");
  for (const rid of ["KB-movement-more","KB-combat-more","KB-vehicle-more","KB-overlay-more","KB-ping-more","KB-menu-more"])
    assert.equal(keys.find(p=>p.rid===rid).role,"header");
  assert.equal(MenuState.search("move forward",keys,[]).filter(p=>p.keybindSlots).length,4);
  assert.throws(()=>MenuState.request(controls,new Map([[actions[0].rid,"W"]]),true),/Unsupported change/);
  assert.match(MenuState.keybindNote({status:"recognized",payload_bytes:288}),/not decoded, not unbound/);
  assert.deepEqual(shown.find(p=>p.rid==="S028-os-cursor").ids,[os]);
  assert.deepEqual(shown.find(p=>p.rid==="S201-mouse").ids,[constrain]);
  assert.ok(!shown.some(p=>p.rid==="S201"));
  const drift=MenuState.present(pages,{...controls,[os]:{...controls[os],b:20945},[constrain]:{...controls[constrain],a:0}});
  assert.deepEqual(drift.find(p=>p.rid==="S028-os-cursor").ids,[]);
  assert.deepEqual(drift.find(p=>p.rid==="S201-mouse").ids,[]);
  assert.ok(drift.some(p=>p.rid==="S201"));
  assert.deepEqual(MenuState.visible(pages,[],true,false,controls),pages);
}
console.log("Passed full keybind action catalog, context separation and native cursor signatures");

// Quick Settings has one flat list; default shortcuts are a fallback only.
{
  const S=require("./menu/state.js");
  const p=(rid,tab,ids,label=rid,parent="",subtab="")=>({rid,tab,subtab,section:tab,label,parent,ids,
    variants:ids.length,evidence:ids.length?"name":"none"});
  const defaults={...p("S013","Quick Settings",["fov","pm-fov"],"Field of View"),section:"Graphics"};
  const mouse=p("S016","Keyboard & Mouse",["mouse"],"Mouse Sensitivity","","Mouse");
  const pad=p("S095","Controller",["stick"],"Stick Sensitivity","","Controller");
  const fov=p("S250","Graphics",["fov"],"Field of View","","View");
  const rows=[defaults,mouse,pad,fov];
  const favoriteLists=[
    {label:"PC Keyboard & Mouse",ids:["mouse","fov"],occupied:2},
    {label:"PC Controller",ids:["stick","fov"],occupied:2},
    {label:"Console Controller",ids:["stick","missing"],occupied:2,unresolved:1}
  ];
  const quick=S.quick(rows,rows,favoriteLists).filter(p=>p.tab==="Quick Settings");
  assert.deepEqual(quick.map(p=>[p.section,p.subtab,p.ids]),[
    ["Controller","",["stick"]],["Keyboard & Mouse","",["mouse"]],["Graphics","",["fov"]]
  ]);
  assert.deepEqual(S.quick(rows,rows,[{label:"PC Controller",ids:[],occupied:1,unresolved:1}]),rows);
  assert.deepEqual(S.quick(rows,rows,[]),rows);
  const fallback=S.quick([defaults,{...pad,tab:"Quick Settings",section:"Controller"},
    {...mouse,tab:"Quick Settings",section:"Keyboard & Mouse"},pad,mouse],[],[]);
  assert.deepEqual(fallback.filter(p=>p.tab==="Quick Settings").map(p=>[p.section,p.subtab]),[
    ["Controller",""],["Keyboard & Mouse",""],["Graphics",""]
  ]);
  assert.deepEqual(defaults.ids,["fov","pm-fov"]);
  assert.equal(mouse.tab,"Keyboard & Mouse");
}

// Only children with reachable expandable parents are hidden on a fresh view.
{
  const S=require("./menu/state.js");
  const page=(rid,label,parent="",subtab="Aiming")=>({rid,label,parent,tab:"Controller",subtab});
  const root=page("root","Sensitivity"), child=page("child","Multiplier","Sensitivity"),
    orphan=page("orphan","Other","Missing parent"), other=page("other","Other sensitivity","Sensitivity","Movement");
  const groups=S.groupCounts([root,child,orphan,other]);
  const opened=new Set();
  assert.equal(groups.get(S.group(root)),1);
  assert.equal(S.hiddenByGroup(root,groups,opened),false);
  assert.equal(S.hiddenByGroup(child,groups,opened),true);
  assert.equal(S.hiddenByGroup(orphan,groups,opened),false);
  assert.equal(S.hiddenByGroup(other,groups,opened),false);
  assert.equal(S.hiddenByGroup(child,groups,opened,true),false);
  opened.add(S.group(root));
  assert.equal(S.hiddenByGroup(child,groups,opened),false);
  opened.delete(S.group(root));
  assert.equal(S.hiddenByGroup(child,groups,opened),true);
}
console.log("Passed flat deduplicated Quick Settings and closed-by-default reachable groups");

// Advanced rows stay off the default subpage; the Advanced tab reveals them in place.
{
  const S=require("./menu/state.js");
  const page=(rid,label,extra={})=>({rid,tab:"Controller",subtab:"Aiming",section:"Aiming",label,parent:"",
    ids:[],variants:0,evidence:"none",role:"",...extra});
  const root=page("root","Sensitivity"), child=page("child","Multiplier",{parent:"Sensitivity"}),
    advHeader=page("S123","Aiming Advanced Settings",{role:"header"}), advRow=page("adv","ADS Timing",{section:"Aiming / More"}),
    keybind=page("kb","Move Forward",{tab:"Keyboard & Mouse",subtab:"Keybinds",section:"Movement",keybindSlots:true,
      advanced:true,role:"keybind"});
  const pages=[root,child,advHeader,advRow,keybind];
  assert.ok(S.isAdvancedRow(child));
  assert.ok(!S.isAdvancedRow(advHeader));
  assert.ok(S.isAdvancedRow(advRow));
  assert.ok(S.isAdvancedRow(keybind));
  assert.ok(!S.isAdvancedRow(root));
  assert.ok(S.subtabHasAdvanced(pages,"Controller","Aiming"));
  assert.ok(S.subtabHasAdvanced(pages,"Keyboard & Mouse","Keybinds"));
  assert.ok(!S.subtabHasAdvanced(pages,"Controller","Movement"));
  const heads=S.groupHeads([root,child]);
  assert.equal(S.hiddenBySectionView(root,"main",heads),false);
  assert.equal(S.hiddenBySectionView(child,"main",heads),true);
  assert.equal(S.hiddenBySectionView(child,"advanced",heads),false);
  // A normal parent only names the group in Advanced; unrelated normal rows stay out.
  assert.equal(S.hiddenBySectionView(root,"advanced",heads),false);
  assert.equal(S.isGroupHeading(root,"advanced",heads),true);
  assert.equal(S.isGroupHeading(root,"main",heads),false);
  assert.equal(S.hiddenBySectionView(page("plain","Vibration"),"advanced",heads),true);
  assert.equal(S.isChildOf(child,root),true);
  assert.equal(S.isChildOf(child,advRow),false);
  assert.equal(S.isChildOf(child,null),false);
  assert.equal(S.isChildOf(root,root),false);
  assert.equal(S.hiddenBySectionView(advRow,"main",heads),true);
  // The Advanced bar replaces the game's own link row on both views.
  assert.equal(S.hiddenBySectionView(advHeader,"main",heads),true);
  assert.equal(S.hiddenBySectionView(advHeader,"advanced",heads),true);
  const entry=page("entry","Advanced Input Settings",{tab:"Keyboard & Mouse",subtab:"Mouse",role:"advancedEntry"});
  assert.ok(!S.isAdvancedRow(entry));
  assert.equal(S.hiddenBySectionView(entry,"main",heads),false);
  assert.equal(S.hiddenBySectionView(entry,"advanced",heads),true);
}
console.log("Passed standard and advanced section view filtering");

// The Advanced drill-down has its own title and close control; the entry row opens the list.
{
  const S=require("./menu/state.js");
  const chrome=(view,extra={})=>S.sectionChrome({query:"",filterActive:0,tab:"Keyboard & Mouse",sub:"Mouse",view,
    sectionTabsActive:true,...extra});
  assert.deepEqual(chrome("main"),{advanced:false,sectionLabel:"Mouse",title:"Keyboard & Mouse",close:false});
  assert.deepEqual(chrome("advanced"),{advanced:true,sectionLabel:"Mouse",title:"Mouse Advanced",close:true});
  assert.equal(chrome("advanced",{sectionTabsActive:false}).title,"Keyboard & Mouse");
  assert.equal(S.sectionChrome({query:"x",filterActive:0,tab:"Keyboard & Mouse",sub:"Mouse",view:"advanced",
    sectionTabsActive:true}).title,"Search results");
  assert.ok(S.subsRowHidden({showCount:false,subCount:4})===false);
  assert.ok(S.subsRowHidden({showCount:false,subCount:1}));
  assert.ok(S.subsRowHidden({showCount:true,subCount:4}));
  const pages=[
    {tab:"Keyboard & Mouse",subtab:"Mouse",section:"Mouse",label:"Sensitivity",parent:"",ids:["x"],variants:1,evidence:"menu-id",role:""},
    {tab:"Keyboard & Mouse",subtab:"Mouse",section:"Mouse / Advanced",label:"ADS Zoom",parent:"",ids:["y"],variants:1,evidence:"menu-id",role:""}
  ];
  const withEntry=S.withAdvancedEntries(pages);
  assert.equal(withEntry.length,pages.length+1);
  assert.equal(withEntry.at(-1).role,"advancedEntry");
  assert.equal(withEntry.at(-1).label,"Advanced Input Settings");
}
console.log("Passed advanced in-list entry and title chrome");

// The Experimental edits toggle is fixed side-nav markup. No page state may hide or move it.
{
  const fs=require("node:fs"), path=require("node:path");
  const read=name=>fs.readFileSync(path.join(__dirname,"menu",name),"utf8").replace(/\r\n/g,"\n");
  const html=read("index.html"), css=read("menu.css"), js=read("menu.js")+read("portable.js");
  const aside=html.slice(html.indexOf("<aside>"),html.indexOf("</aside>"));
  const toggles=aside.slice(aside.indexOf('<div class="toggles">'));
  assert.ok(aside.includes('<div class="toggles">'));
  assert.deepEqual([...toggles.matchAll(/<input type="checkbox" id="(\w+)">([^<]+)</g)].map(m=>[m[1],m[2]]),
    [["dev","Developer details"],["experimental","Experimental edits"],["hiddenSettings","Hidden settings"]]);
  assert.ok(!/\bhidden\b(?!Settings)/.test(toggles.replace(/title="[^"]*"/g,"").replace(/>[^<]*</g,"><")));
  // Scripts may only read its state, set its state or listen to it.
  const uses=[...js.matchAll(/\$\("experimental"\)\.(\w+)/g)].map(m=>m[1]);
  assert.ok(uses.length);
  assert.deepEqual([...new Set(uses)].sort(),["checked","onchange"]);
  assert.ok(!/["'.](toggles|devToggle)\b/.test(js));
  // Pinned on short windows; wrapped rather than scrolled sideways on narrow ones.
  assert.match(css,/\.toggles\{position:sticky;bottom:0;/);
  assert.match(css,/\.toggles\{position:static;display:flex;flex-wrap:wrap;/);
  assert.ok(!/(toggles|devToggle|#experimental)[^{}]*\{[^}]*(display:none|visibility:hidden)/.test(css));
}
console.log("Passed always-shown side navigation toggles");

// Experimental is a fixed side-nav entry holding the user's own pins, not a list of trial records.
{
  const fs=require("node:fs"), path=require("node:path");
  const read=name=>fs.readFileSync(path.join(__dirname,"menu",name),"utf8").replace(/\r\n/g,"\n");
  const html=read("index.html"), css=read("menu.css"), js=read("menu.js");
  const icons=js.slice(js.indexOf("const icons = {"),js.indexOf("};",js.indexOf("const icons = {")));
  assert.deepEqual([...icons.matchAll(/^  "?([\w &]+?)"?: "M/gm)].map(m=>m[1]),["Quick Settings","Keyboard & Mouse",
    "Controller","Graphics","Audio","Interface","Account & Network","Experimental","All records"]);
  // Developer details gates All records only.
  const nav=js.slice(js.indexOf("function nav() {"),js.indexOf("function showDetail"));
  assert.deepEqual([...nav.matchAll(/if \((.*)\) continue;/g)].map(m=>m[1]),["!developer && name === rawTab"]);
  assert.ok(html.includes("Track settings you're experimenting with in this panel for quick access."));
  assert.ok(js.includes("No Experimental settings yet. Use the flask on a setting to add it here."));
  assert.ok(!/nav button:last-child\{margin-top:22px\}/.test(css));
  assert.ok(!js.includes("localStorage"));

  const S=require("./menu/state.js");
  const row=(rid,tab,ids,extra={})=>({rid,tab,subtab:"Aiming",section:"Aiming",label:rid,parent:"",ids,variants:ids.length,evidence:"menu-id",...extra});
  const quick=row("S005","Quick Settings",["a"],{section:"Controller"}), home=row("S099","Controller",["a","a2"]);
  const audio=row("S268","Audio",["v"]), late=row("S104","Controller",["b"]);
  const hidden=row("O001","Graphics",["h"],{extra:true}), candidate=row("S900","Interface",["a"],{evidence:"candidate"});
  const raw=["a","v","b","h","r"].map(id=>row("","All records",[id],{evidence:"raw"}));
  const view=pins=>S.pinnedPages(pins,"Experimental",[[candidate,quick,home,audio,late],[hidden],raw]);
  assert.deepEqual(view([]),{pages:[],missing:0});
  const shown=view(["a","v","b","h","r","gone"]);
  assert.deepEqual(shown.pages.map(p=>[p.rid,p.section,p.pin]),
    [["S099","Controller","a"],["S104","Controller","b"],["S268","Audio","v"],["O001","Graphics","h"],["","Exact records","r"]]);
  assert.ok(shown.pages.every(p=>p.tab==="Experimental" && p.subtab===""));
  assert.equal(shown.missing,1);
  assert.equal(home.tab,"Controller");
  assert.equal(view(["a","a2"]).pages.length,1);
  // Every copy of a setting shows the same flask state, whichever saved version was pinned.
  assert.ok(S.isPinned(["a2"],home,"a") && S.isPinned(["a"],quick,"a") && !S.isPinned(["a2"],quick,"a"));
  assert.equal(S.isPinned([],{ids:[]},null),false);
  assert.equal(S.pinKey(home,"a2"),"a2");
}
console.log("Passed Experimental side navigation entry and saved pins");

// The star edits the user's Quick Settings on top of the in-game favorites. The flask is a separate list.
{
  const S=require("./menu/state.js");
  const row=(rid,tab,ids,extra={})=>({rid,tab,subtab:"Main",section:tab,label:rid,parent:"",ids,variants:ids.length,evidence:"menu-id",...extra});
  const old=row("S013","Quick Settings",["fov","pm-fov"],{section:"Graphics"}), fov=row("S250","Graphics",["fov","pm-fov"]);
  const pad=row("S095","Controller",["stick"]), child=row("S096","Controller",["zoom"],{parent:"S095"});
  const volume=row("S268","Audio",["volume"]), hidden=row("O001","Interface",["extra"],{extra:true});
  const raw=["fov","record"].map(id=>row("","All records",[id],{evidence:"raw"}));
  const rows=[old,fov,pad,child,volume], favorites=[{label:"PC Controller",ids:["stick","fov"],occupied:2}];
  const none={added:[],removed:[],seeds:["stick","fov"]};
  const list=(stars,saved=favorites)=>S.quick(rows,[...rows,hidden],saved,stars,raw)
    .filter(p=>p.tab==="Quick Settings").map(p=>[p.section,p.rid,p.ids.join()]);
  const seeded=[["Controller","S095","stick"],["Graphics","S250","fov"]];
  assert.deepEqual(list(undefined),seeded);
  assert.deepEqual(list(none),seeded);
  // Normal, Advanced child, hidden and record-only rows can all be starred. Each shows once, flat.
  let stars=none;
  for (const id of ["volume","zoom","extra","record","stick"]) stars=S.star(stars,[id],true);
  assert.deepEqual(list(stars),[["Controller","S095","stick"],["Controller","S096","zoom"],["Graphics","S250","fov"],
    ["Audio","S268","volume"],["Interface","O001","extra"],["Exact records","","record"]]);
  assert.ok(S.quick(rows,rows,favorites,stars,raw).filter(p=>p.tab==="Quick Settings").every(p=>!p.parent && !p.subtab));
  // Removing a favorite is remembered. Removing the user's own star leaves nothing behind.
  stars=S.star(none,["fov","pm-fov"],false);
  assert.deepEqual(stars,{added:[],removed:["fov"],seeds:none.seeds});
  assert.deepEqual(list(stars),[seeded[0]]);
  assert.deepEqual(list(S.star(stars,["pm-fov"],true)),[seeded[0],["Graphics","S250","pm-fov"]]);
  assert.deepEqual(list(S.star(stars,["fov"],true)),seeded);
  assert.deepEqual(S.star(S.star(none,["volume"],true),["volume"],false),none);
  assert.deepEqual(none,{added:[],removed:[],seeds:["stick","fov"]});
  // An emptied page stays empty instead of bringing the old shortcuts back.
  assert.deepEqual(list(S.star(stars,["stick"],false)),[]);
  // Without favorites the old shortcuts are the seed, and they can be removed too.
  const bare={added:[],removed:[],seeds:["fov","pm-fov"]};
  assert.deepEqual(list(bare,[]),[["Graphics","S013","fov,pm-fov"]]);
  assert.deepEqual(list(S.star(bare,["volume"],true),[]),[["Graphics","S013","fov,pm-fov"],["Audio","S268","volume"]]);
  assert.deepEqual(list(S.star(bare,["fov","pm-fov"],false),[]),[]);
  // The flask panel reads its own list only, and shows a starred setting from its home page.
  const starred=S.quick(rows,rows,favorites,S.star(none,["volume"],true),raw);
  assert.deepEqual(S.pinnedPages([],"Experimental",[starred,raw]).pages,[]);
  assert.deepEqual(S.pinnedPages(["volume"],"Experimental",[starred,raw]).pages.map(p=>[p.rid,p.section]),[["S268","Audio"]]);

  const js=require("node:fs").readFileSync(require("node:path").join(__dirname,"menu","menu.js"),"utf8");
  assert.ok(js.includes('marks.append(markButton("star", page, id), markButton("flask", page, id));'));
  assert.ok(js.includes("if (id) node.append(markButtons(page, id));"));
  assert.ok(js.includes("No Quick Settings yet. Use the star on a setting to add it here."));
}
console.log("Passed Quick Settings star, removals and star/flask independence");

// Project the individual stored values without claiming the combined presets are known.
{
  const M = require("./menu/state.js");
  const page = (rid,ids) => ({rid,ids,tab:"Quick Settings",section:"Test",label:rid,
    variants:ids.length,role:"pending",evidence:"candidate"});
  const source = [page("S244",["relight","half"]),page("S249",["water","wet"]),
    page("S082",["toggle","dynamic"]),page("S276",["chat"]),
    {...page("S093",["duration","token"]),evidence:"menu-id",role:""}];
  const native = name=>({name,portable:{native:true},access:"EDIT"});
  const c = {
    relight:native("ReflectionProbeRelighting"),half:native("ReflectionProbeHalfResolution"),
    water:native("WaterCausticsMode"),wet:native("WaterWaveWetness"),
    toggle:{name:"ToggleQuickInventory",trial:{}},dynamic:{name:"ToggleQuickInventoryDynamic",trial:{}},
    chat:{name:"AutoJoinVoiceChatAtMatchStart"},mute:{name:"VoiceMuteStrategy",key:"A85884AD@0",trial:{}},
    duration:{kind:"i32",access:"EDIT"},token:{kind:"string",access:"READ ONLY"}
  };
  const plain=M.present(source,c), trial=M.present(source,c,true);
  assert.deepEqual(plain.filter(p=>!M.blocked(p)).map(p=>p.ids),
    [["relight"],["half"],["water"],["wet"],["duration"]]);
  assert.deepEqual(trial.filter(p=>!M.blocked(p)).map(p=>p.ids),
    [["relight"],["half"],["water"],["wet"],["toggle"],["dynamic"],["mute"],["duration"]]);
  assert(M.blocked(trial.find(p=>p.rid==="S276")));
  assert(!M.present(source,{...c,wet:{name:"WaterWaveWetness",access:"READ ONLY"}})
    .some(p=>p.ids.includes("wet")&&!M.blocked(p)));
  assert.equal(source[0].ids.length,2);
}
console.log("Passed independent graphics, paired delay, inventory and voice controls");
