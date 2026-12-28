"use strict";
// Optional. Run with node test_advanced_ui.cjs from reencode. Needs Python for the synthetic model.
// Renders every page and its Advanced page with the real scripts and a small DOM stand-in.
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const read = name => fs.readFileSync(path.join(__dirname, "menu", name), "utf8");
const python = require("node:child_process").spawnSync("python", ["-B", "-c",
  "import json,sys;sys.path[:0]=['.','../decoder'];import menu_editor;from test_transfer import synthetic;" +
  "print(json.dumps(menu_editor.model(synthetic())))"], {cwd: __dirname, maxBuffer: 1 << 28, encoding: "utf8"});
if (python.error) {
  console.log("Skipped Advanced page checks: Python not found");
  process.exit(0);
}
assert.equal(python.status, 0, python.stderr);

class Node {
  constructor(tag) {
    Object.assign(this, {tag, dataset: {}, style: {setProperty() {}}, attrs: {}, children: [], parentNode: null, className: "",
      textContent: "", value: "", scrollTop: 0, offsetTop: 0});
    const names = () => this.className.split(" ").filter(Boolean);
    const has = name => names().includes(name);
    this.classList = {contains: has, add: name => { if (!has(name)) this.className = [...names(), name].join(" "); },
      remove: name => { this.className = names().filter(n => n !== name).join(" "); },
      toggle: (name, on = !has(name)) => on ? this.classList.add(name) : this.classList.remove(name)};
  }
  append(...nodes) { for (const n of nodes) { if (n instanceof Node) n.parentNode = this; this.children.push(n); } }
  prepend(...nodes) { for (const n of nodes) if (n instanceof Node) n.parentNode = this; this.children.unshift(...nodes); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) { delete this.attrs[name]; }
  addEventListener() {}
  add(option) { this.append(option); }
  scrollIntoView() {}
  contains(node) { return this.all().includes(node); }
  all() { return this.children.filter(n => n instanceof Node).flatMap(n => [n, ...n.all()]); }
  matches(selector) {
    return selector.split(",").some(s => {
      const attr = /\[data-(\w+)="(.*)"\]/.exec(s), cls = /^\.(\w+)$/.exec(s);
      return attr ? this.dataset[attr[1]] === attr[2] : cls ? this.classList.contains(cls[1]) : this.tag === s;
    });
  }
  querySelectorAll(selector) { return this.all().filter(n => n.matches(selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  focus() { document.activeElement = this; }
  get isConnected() { return [...ids.values()].some(root => root === this || root.contains(this)); }
  get firstElementChild() { return this.children[0]; }
  get text() { return this.textContent + this.children.map(n => n.text ?? n.textContent ?? "").join(""); }
}
const ids = new Map([...read("index.html").matchAll(/\bid="([^"]+)"/g)].map(m => [m[1], new Node("div")]));
for (const n of ids.values()) new Node("div").append(n);
const document = Object.assign(new Node("document"), {body: new Node("body"), activeElement: null,
  createElement: tag => new Node(tag), createElementNS: (_, tag) => new Node(tag),
  createTextNode: text => ({textContent: text}), getElementById: id => ids.get(id) || null});
const context = vm.createContext({document, window: new Node("window"), console, setTimeout: () => 0, clearTimeout() {},
  fetch: () => new Promise(() => {}), location: {href: "http://127.0.0.1/"},
  Option: function (text, value) { return Object.assign(new Node("option"), {textContent: text, value}); }});
// The startup screen needs markup that is not parsed here, so only its first paint is left out.
vm.runInContext(["state.js", "display.js", "portable.js", "menu.js"].map(read).join("\n;\n")
  .replace("\n  paint({});\n", "\n"), context);
const run = code => vm.runInContext(code, context);
context.model = JSON.parse(python.stdout);
run("load(model)");
const $ = id => ids.get(id), list = $("list");
const rows = () => list.querySelectorAll(".row"), heads = () => list.querySelectorAll(".groupHead");
const show = (tab, sub, view) => {
  Object.assign(context, {nextTab: tab, nextSub: sub, nextView: view});
  run("go(nextTab, nextSub); sectionView = nextView; render()");
};
const press = (node, key, extra = {}) => {
  const event = {key, target: node, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {}, ...extra};
  node.onkeydown(event);
  return event.prevented;
};
const S = run("MenuState");
const pagesOf = () => {
  const seen = new Map();
  for (const p of run("mainPages()")) if (p.tab !== "Quick Settings") {
    const key = p.tab + "|" + p.subtab;
    if (!seen.has(key)) seen.set(key, []);
    seen.get(key).push(p);
  }
  return seen;
};
const CONTROLS = new Set(["input", "select", "button"]);
const checkLines = where => {
  // A child is indented under its own parent. The accent is on that parent and on nothing else.
  let parent = "", header = null;
  const accented = new Set();
  for (const n of list.children) {
    if (n.classList.contains("groupHead")) { parent = n.textContent; header = null; continue; }
    if (n.classList.contains("group")) { parent = ""; header = null; continue; }
    if (!n.classList.contains("row")) continue;
    const page = run("mainPages()").find(p => p.rid === n.dataset.rid);
    if (n.classList.contains("child")) {
      assert.equal(page.parent, parent, where + " " + n.dataset.rid);
      if (header) accented.add(header);
    } else {
      assert.ok(!page.parent || page.parent !== parent, where + " " + n.dataset.rid + " should be indented");
      assert.ok(!page.parent, where + " " + n.dataset.rid + " has no header above it");
      parent = page.label;
      header = n;
    }
    assert.ok(!n.classList.contains("additional"));
  }
  assert.deepEqual(list.querySelectorAll(".parent").map(n => n.dataset.rid), [...accented].map(n => n.dataset.rid), where);
  // No heading sits directly on top of another, and none is left without a row.
  list.children.forEach((n, i) => {
    if (n.classList.contains("group")) assert.ok(list.children[i + 1]?.classList.contains("row"), where + " stacked " + n.textContent);
  });
};

// Every page: a setting is on the normal page or on Advanced, never both, and never on neither.
// Developer details only adds detail, so its pages must be laid out exactly like the ones without it.
const layouts = new Map();
for (const [mode, setup] of [["normal", "expanded=false; enabled=false"], ["experimental", "expanded=false; enabled=true"],
  ["hidden", "expanded=true; enabled=false"], ["all", "expanded=true; enabled=true"]]) for (const dev of [false, true]) {
  run("developer=" + dev + ";" + setup + "; render()");
  let bars = 0, indented = 0;
  const layout = JSON.stringify(run("mainPages()").map(p => [p.rid, p.tab, p.subtab, p.section, p.parent, p.label]));
  assert.doesNotMatch(layout, /october/i, mode);
  if (dev) assert.equal(layout, layouts.get(mode), mode + " changes with Developer details");
  else layouts.set(mode, layout);
  for (const [key, pages] of pagesOf()) {
    const [tab, sub] = key.split("|"), where = mode + " " + key;
    show(tab, sub, "main");
    assert.doesNotMatch(list.text + $("subs").text + $("title").text, /october/i, where);
    const main = [...new Set(rows().map(n => n.dataset.rid))], bar = list.querySelector(".advancedEntry");
    checkLines(where);
    assert.equal(heads().length, 0, where);
    let advanced = [], named = [];
    // Motion Sensor Function has its own Advanced page, reached from its own bar.
    const views = list.querySelectorAll(".advancedEntry").map(n => n.dataset.rid.endsWith("-motion") ? "motion" : "advanced");
    assert.deepEqual(views, key === "Controller|Aiming" ? ["advanced", "motion"] : bar ? ["advanced"] : [], where + " bars");
    for (const view of views) {
      bars++;
      show(tab, sub, view);
      const shown = [...new Set(rows().map(n => n.dataset.rid))];
      advanced.push(...shown);
      indented += list.querySelectorAll(".child").length;
      assert.equal($("subs").hidden, true, where + " Advanced keeps the page tabs");
      for (const p of pages) if (shown.includes(p.rid))
        assert.ok(p.role !== "header" || p.ids.length, where + " empty header " + p.rid);
      named.push(...heads().map(n => n.dataset.rid));
      checkLines(where + " " + view);
      assert.ok(shown.length, where + " " + view + " is empty");
      assert.equal(list.querySelectorAll(".linkRow").length, 0, where + " Advanced links to an Advanced page");
      if (key === "Controller|Aiming") assert.equal(shown.some(rid => rid === "O007"), view === "motion", where + " " + view);
      for (const head of heads()) {
        assert.equal(head.all().length, 0, where + " heading holds a control");
        assert.equal(head.onclick, undefined);
        const next = list.children[list.children.indexOf(head) + 1];
        assert.ok(next.classList.contains("child"), where + " " + head.textContent + " has no child below it");
      }
    }
    assert.deepEqual(main.filter(rid => advanced.includes(rid)), [], where + " shows rows twice");
    assert.equal(new Set([...main, ...advanced]).size, main.length + advanced.length, where + " repeats a row");
    for (const p of pages) {
      if (main.includes(p.rid) || advanced.includes(p.rid)) continue;
      // Only rows that hold no value may be left out: group headers and links that the bar replaces.
      assert.equal(p.ids.length, 0, where + " lost " + p.rid);
      assert.equal(p.role, "header", where + " lost " + p.rid);
    }
    for (const rid of named) assert.ok(main.includes(rid) || pages.find(p => p.rid === rid).role === "header", where + " " + rid);
  }
  assert.ok(bars > 10);
  assert.ok(indented > 140, mode + " lost its indented settings");
}
run("developer=false; expanded=false; enabled=false; render()");
console.log("Passed one place per setting and full reachability on every page");

// The example from the Mouse page, and placement that follows the hierarchy instead of a label.
{
  show("Keyboard & Mouse", "Mouse", "advanced");
  const names = heads().map(n => n.textContent);
  assert.ok(names.includes("Mouse Sensitivity") && names.includes("ADS Sensitivity Multiplier"));
  assert.ok(!rows().some(n => ["S016", "S022", "S028"].includes(n.dataset.rid)));
  const row = extra => ({rid: "x", tab: "T", subtab: "S", section: "", parent: "", label: "Plain", ids: [], role: "", ...extra});
  assert.equal(S.isAdvancedRow(row({label: "Aiming Advanced Settings"})), false);
  assert.equal(S.isAdvancedRow(row({section: "HUD • Advanced Colors"})), false);
  for (const extra of [{section: "Aiming / More"}, {section: "Mouse / Advanced"}, {section: "Overlay • Advanced"},
    {parent: "Other"}, {advanced: true}]) assert.equal(S.isAdvancedRow(row(extra)), true);
  assert.equal(S.isAdvancedRow(row({rid: "S207", parent: "Custom Frame Rate Limit"})), false);
  // A second row with the parent's label is not the parent.
  const parent = row({rid: "a"}), child = row({rid: "b", parent: "Plain"}), other = row({rid: "c"});
  assert.deepEqual([...S.groupHeads([parent, child, other])], [parent]);
}
// Each Advanced bar sits in the section it belongs to, and advanced Aiming rows sit under Aiming.
{
  show("Controller", "Aiming", "main");
  const order = list.children.map(n => n.classList.contains("group") ? "# " + n.textContent : n.dataset.rid);
  const aiming = order.indexOf("# Aiming"), assist = order.indexOf("# Aim Assist");
  assert.ok(aiming < order.indexOf("ADV-Controller-Aiming") && order.indexOf("ADV-Controller-Aiming") < assist);
  const motion = order.indexOf("ADV-Controller-Aiming-motion");
  assert.ok(order.indexOf("# Motion Sensor Function: Camera Control") < motion && motion === order.length - 1);
  show("Controller", "Aiming", "advanced");
  assert.ok(!list.text.includes("Aiming / More"));
  assert.equal(list.children.filter(n => n.classList.contains("group")).at(-1).textContent, "Aiming");
}
// Every Advanced bar closes the section most of its settings belong to, on every page.
{
  const homes = {"Keyboard & Mouse|Movement": "Movement Behaviors", "Keyboard & Mouse|Combat": "Combat Behaviors",
    "Controller|Movement": "Movement Behaviors", "Controller|Combat": "Combat Behaviors",
    "Graphics|Quality": "Global Quality", "Audio|Audio": "Volumes", "Interface|Global": "Telemetry",
    "Interface|Readability": "Readability", "Interface|Gameplay HUD": "HUD", "Keyboard & Mouse|Keybinds": "Keybinds",
    "Audio|Voice Chat": "Voice Chat", "Account & Network|": "Notification Alerts"};
  for (const [key, home] of Object.entries(homes)) {
    const [tab, sub] = key.split("|");
    show(tab, sub, "main");
    const order = list.children, bar = order.findIndex(n => n.classList.contains("advancedEntry"));
    const heading = order.slice(0, bar).reverse().find(n => n.classList.contains("group"));
    assert.equal(heading.textContent, home, key);
    assert.ok(!order[bar + 1] || order[bar + 1].classList.contains("group"), key + " bar is not last in its section");
    show(tab, sub, "advanced");
    assert.doesNotMatch(list.children.filter(n => n.classList.contains("group")).map(n => n.textContent).join("|"),
      / \/ (More|Advanced)|^Move$/, key);
  }
}
// Custom Frame Rate Limit keeps its three limits indented on Display. There is no Display Advanced bar.
{
  show("Graphics", "Display", "main");
  assert.equal(list.querySelector(".advancedEntry"), null);
  const order = list.children.map(n => n.dataset.rid || n.textContent);
  const limit = order.indexOf("S206");
  assert.ok(order.indexOf("Power Saving") < limit);
  assert.deepEqual(order.slice(limit, limit + 4), ["S206", "S207", "S208", "S209"]);
  assert.ok(list.querySelector('[data-rid="S206"]').classList.contains("parent"));
  for (const rid of ["S207", "S208", "S209"])
    assert.ok(list.querySelector('[data-rid="' + rid + '"]').classList.contains("child"), rid);
  assert.ok(!S.subtabHasAdvanced(run("mainPages()"), "Graphics", "Display"));
}
console.log("Passed Advanced group headings and placement rules");

// One accent rule: green for the selected row, blue for a header with settings indented under it, nothing else.
{
  const css = read("menu.css"), rules = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(m => [m[1].trim(), m[2]]).filter(([s]) => /\.row\b|\.linkRow|\.groupHead/.test(s));
  const lines = rules.filter(([, body]) => /border-left-color/.test(body)).map(([s]) => s);
  assert.deepEqual(lines, [".row.selected", ".row.parent:not(.selected)"]);
  assert.match(rules.find(([s]) => s === ".row.parent:not(.selected)")[1], /border-left-color:var\(--aqua\)/);
  assert.ok(!rules.some(([s, body]) => /\.groupHead/.test(s) && /border-left|background/.test(body)));
  assert.equal(rules.find(([s]) => s === ".row.child")[1].replace(/margin-left:clamp\([^)]*\)/, ""), "");
  // The divider belongs to the list, so every page has exactly one, with or without tabs.
  assert.match(css, /#list\{border-top:1px solid var\(--line\)/);
  assert.doesNotMatch(/#subs\{[^}]*\}/.exec(css)[0], /border/);
  assert.match(rules.find(([s]) => s === ".row.selected")[1], /border-left-color:var\(--green\)/);
  const spread = hex => { const v = hex.match(/../g).map(h => parseInt(h, 16)); return Math.max(...v) - Math.min(...v); };
  assert.ok(spread(/background:#(\w{6})/.exec(rules.find(([s]) => s === ".row:hover")[1])[1]) < 24);
  assert.doesNotMatch(css, /\.additional/);
  assert.doesNotMatch(read("menu.js"), /"additional"/);
}
// Search and filter results stand without their parent, so none is indented or accented.
for (const setup of ['$("search").value="sensitivity"; render()',
  '$("search").value=""; filterState={sets:{category:["Keyboard & Mouse|Mouse"]}}; render()']) {
  run(setup);
  assert.ok(rows().length > 5);
  assert.equal(list.querySelectorAll(".child,.parent").length, 0);
}
run("filterState=emptyFilters(); render()");
// The routing table in state.js consumes historical keys. Only current labels may reach the UI.
for (const page of [...context.model.pages, ...context.model.extras])
  assert.doesNotMatch(S.shareCategoryKey(page), /october/i);
for (const file of ["index.html", "menu.js", "display.js", "portable.js"])
  assert.doesNotMatch(read(file), /october/i, file);
// A link to a hidden setting turns Hidden settings on and lands on that setting.
{
  const id = run("data.extras.find(p => p.ids.length && !currentPages.some(q => q.ids.includes(p.ids[0]))).ids[0]");
  context.hiddenId = id;
  run("jump(allPages.find(p => p.ids.includes(hiddenId)), hiddenId)");
  assert.equal(run("expanded"), true);
  assert.ok(rows().some(n => n.dataset.id === id));
  run("expanded=false; render()");
}
console.log("Passed row accent rules on pages, search and filters");

// The Advanced bar is one control: no inner button, a hidden chevron, and mouse, Enter and Space.
for (const [key] of pagesOf()) {
  const [tab, sub] = key.split("|");
  show(tab, sub, "main");
  const bar = () => list.querySelector(".advancedEntry");
  if (!bar()) continue;
  assert.equal(bar().attrs.role, "button");
  assert.equal(bar().tabIndex, 0);
  assert.ok(bar().attrs["aria-label"].trim() === bar().attrs["aria-label"] && bar().attrs["aria-label"]);
  assert.ok(!bar().all().some(n => CONTROLS.has(n.tag)), key);
  assert.doesNotMatch(bar().text, /Open/);
  assert.equal(bar().querySelector(".chevron").attrs["aria-hidden"], "true");
  for (const open of [n => n.onclick({target: n, stopPropagation() {}}), n => assert.ok(press(n, "Enter")),
    n => assert.ok(press(n, " "))]) {
    open(bar());
    assert.equal(run("sectionView"), "advanced");
    assert.equal(bar(), null);
    assert.equal(document.activeElement, $("closeAdvanced"));
    $("closeAdvanced").onclick();
    assert.equal(run("sectionView"), "main");
    assert.equal(document.activeElement, bar());
  }
  const motion = list.querySelector('.advancedEntry[data-rid$="-motion"]');
  if (motion) {
    motion.onclick({target: motion, stopPropagation() {}});
    assert.equal(run("sectionView"), "motion");
    assert.equal($("title").textContent, "Motion Sensor Function Advanced");
    $("closeAdvanced").onclick();
    assert.equal(document.activeElement, list.querySelector('.advancedEntry[data-rid$="-motion"]'));
  }
  press(bar(), "Tab");
  press(bar(), "Enter", {repeat: true});
  assert.equal(run("sectionView"), "main");
}
// A link found by search still opens its page, and headers above their own settings give no stale hint.
run('$("search").value="mouse advanced settings"; render()');
{
  const link = rows().find(n => n.dataset.rid === "S028");
  assert.ok(link.classList.contains("linkRow"));
  link.onclick({target: link, stopPropagation() {}});
  assert.equal(run("tab+'|'+sub+'|'+sectionView"), "Keyboard & Mouse|Mouse|advanced");
  assert.equal($("search").value, "");
  run('$("search").value="look inversion"; render()');
  rows().find(n => n.dataset.rid === "S025-group").onclick();
  assert.doesNotMatch($("inspect").text, /Open this group/);
}
console.log("Passed Advanced bar mouse and keyboard operation");

// Shared settings use the same draft machinery as manual edits. Bulk opt-ins skip conflicting drafts.
{
  $("dialog").showModal = function () { this.open = true; };
  run('load(model); enabled = false; changes.clear()');
  const id = key => Object.keys(context.model.controls).find(k => context.model.controls[k].key === key);
  const fov = id("D4261084@0"), delay = id("1E790B0B@0"), ordinary = id("Fov@1"), conflict = id("4D934C4D@0");
  assert.ok(fov && delay && ordinary && conflict);
  context.preview = {shared:4, values:{[fov]:"120",[delay]:"short",[ordinary]:"105",[conflict]:"0.001"},
    experimental:[fov,conflict], choices:{[delay]:{choice:"example"}}};
  context.conflict = conflict;
  run('changes.set(conflict,"0.002"); importPreview(preview)');
  const include = $("changes").querySelectorAll(".checkLine");
  const toggle = (input, on) => { input.checked = on; input.onchange(); };
  assert.equal($("actions").children.length, 0);
  assert.equal(run("changes.size"), 2);
  assert.equal(run("changes").get(ordinary), "105");
  assert.equal(run("enabled"), false);
  assert.equal(include.length, 2);
  for (const option of include) toggle(option.firstElementChild, true);
  assert.equal(run("enabled"), true);
  const plan = run("MenuState.request(controls,changes,enabled)");
  assert.equal(plan.experimental[fov],"120");
  assert.equal(plan.experimental[conflict],"0.002");
  assert.equal(plan.choices[delay].choice,"example");
  assert.equal(plan.edits[ordinary],"105");
  const conflictInput = $("changes").querySelector(".conflict").firstElementChild;
  toggle(conflictInput, true);
  assert.equal(run("changes.get(conflict)"), "0.001");
  toggle(conflictInput, false);
  assert.equal(run("changes.get(conflict)"), "0.002");
  for (const option of include) toggle(option.firstElementChild, false);
  assert.equal(run("changes.size"), 2);
  assert.equal(run("enabled"), false);
  assert.equal(context.model.controls[delay].incoming, undefined);

  // A fresh preview may overlap an earlier copied choice. Switching tabs, excluding a category
  // and undoing an override must all preserve its original record and any companion flag.
  const view = {id:"Graphics|View", label:"View", group:"Graphics"};
  const mouse = {id:"Keyboard & Mouse|Mouse", label:"Mouse", group:"Keyboard & Mouse"};
  context.preview = {shared:1, values:{[ordinary]:"105"}, catalog:[view,mouse]};
  run("changes.clear(); importPreview(preview)");
  const panel = () => $("changes").querySelector(".excludeMore");
  const tab = index => panel().querySelectorAll("button")[index].onclick();
  const exclude = on => toggle(panel().querySelector("input"), on);
  const change = () => $("changes").querySelector(".change");
  assert.equal(run("changes").get(ordinary), "105");
  tab(1);
  assert.equal(change().firstElementChild.checked, true);
  assert.doesNotMatch($("changes").text, /october/i);
  tab(0);
  exclude(true);
  assert.equal(change(), null);
  assert.equal(run("changes.size"), 0);
  exclude(false);
  assert.equal(run("changes").get(ordinary), "105");
  toggle(change().firstElementChild, false);
  tab(1);
  assert.equal(change().firstElementChild.checked, false);
  assert.equal(run("changes.size"), 0);

  context.ordinary = ordinary;
  const c = context.model.controls[ordinary];
  const prior = c.incoming = {value:"100",record:{choice:"prior"}};
  const flag = c.companion = {value:"100",flags:{example:"1"}};
  run('changes.set(ordinary,"100"); importPreview(preview)');
  assert.equal(c.incoming, prior);
  toggle(change().firstElementChild, true);
  assert.equal(c.incoming, undefined);
  assert.equal(c.companion, undefined);
  exclude(true);
  assert.equal(run("changes.get(ordinary)"), "100");
  assert.equal(c.incoming, prior);
  assert.equal(c.companion, flag);
}
console.log("Passed immediate import, exclusions, opt-ins and conflicting draft protection");

async function archiveList() {
  context.archive = {id:"local", label:"before swap - 2 changes (trial-1)", accounts:["1234567"],
    created:"2026-12-26 12-30-00", restore:{eligible:true}};
  run('data.live={mode:"live",account:"1234567"}; api=async part=>part==="archives" ? {archives:[archive]} : archive.restore');
  await run("restoreBackupDialog()");
  const pick = $("changes").querySelector(".archivePick");
  assert.ok(pick, $("changes").text);
  assert.match(pick.text, /Before swap · 2 changes/);
  assert.match(pick.text, /2026-12-26 12:30/);
  await pick.onclick();
  assert.equal($("dialogTitle").textContent, "Restore this backup?");
  assert.match($("changes").text, /2026-12-26 12:30/);
  const confirm = $("changes").querySelector(".checkLine").firstElementChild;
  assert.equal($("actions").children.at(-1).disabled, true);
  confirm.checked = true;
  confirm.onchange();
  assert.equal($("actions").children.at(-1).disabled, false);
  console.log("Passed populated archive list and restore confirmation");
}
async function configReady() {
  // Use the actual event handlers and verify that the underlying controls survive Share.
  const id = Object.keys(context.model.controls).find(k => context.model.controls[k].key === "FD578836@1");
  assert.ok(id);
  const draft = {id, before:"3.96", stored:"2.96"};
  const result = {ok:true, preview:"verified", changes:[draft], stores:12};
  const dialog = $("dialog"), overlay = $("shareOverlay");
  for (const node of [dialog, overlay]) {
    node.showModal = () => { node.open = true; };
    node.close = () => { node.open = false; };
  }
  dialog.append($("changes"), $("actions"), $("layer"));
  overlay.append($("shareBody"));
  const track = new Node("progress"), label = new Node("span"), count = new Node("span");
  $("layerGauge").querySelector = () => track;
  $("layerGauge").querySelectorAll = () => [label, count];
  $("bootGauge").cloneNode = () => $("layerGauge");
  const calls = [], files = [];
  const actions = () => $("actions").children.map(n => n.textContent);
  const tick = () => new Promise(resolve => setImmediate(resolve));
  let fail = false, failDownload = false;
  context.testApi = async (path, body) => {
    calls.push([path, JSON.parse(JSON.stringify(body || {}))]);
    if (path === "verify") return {job:"verified"};
    if (path === "job/verified") return {id:"verified",step:15,total:15,status:"done",result:fail ?
      {ok:false,checks:[{ok:false,detail:"Bad store"}]} : result};
    if (path === "share-preview") return {total:1,counts:{standard:1}};
    if (path === "swap") return {job:"swapped"};
    if (path === "job/swapped") return {status:"done",result:{players:"P:/players",archive:"A:/archive"}};
    if (path === "open") return {ok:true};
    throw Error("Unexpected route " + path);
  };
  context.testZip = async (path, body) => {
    calls.push([path, JSON.parse(JSON.stringify(body))]);
    if (failDownload) throw Error("Try again");
    return "portable zip";
  };
  context.testDownload = (zip, name) => files.push([zip, name]);
  context.window.matchMedia = () => ({matches:true});
  context.vertical = id;
  run('api=testApi; fetchZip=testZip; downloadFile=testDownload; model.live={mode:"live",can_swap:true,' +
    'players:"P:/players",game_flags:4}; load(model); send({type:"loaded"}); developer=true;' +
    'controls[vertical].current="3.96"; changes.set(vertical,"2.96"); review()');
  assert.deepEqual(actions(), ["Generate config"]);
  const verifying = $("actions").firstElementChild.onclick();
  assert.equal(run("flow.view"), "verifying");
  assert.ok(dialog.open && !$("layer").hidden && $("actions").inert);
  assert.ok(dialog.classList.contains("configFlow"));
  assert.equal($("dialogTitle").textContent, "Review changes");
  await verifying;
  assert.deepEqual(calls.map(c => c[0]), ["verify","job/verified"]);
  assert.equal(calls[0][1].changes.edits[id], "2.96");
  assert.equal(track.value,100);
  assert.ok(dialog.open && $("layer").hidden && !$("actions").inert);
  assert.ok(dialog.classList.contains("configFlow") && dialog.classList.contains("configReady"));
  assert.equal($("dialogTitle").textContent, "Config ready");
  assert.deepEqual(actions(), ["Back to settings","Share config","Swap"]);
  assert.match($("changes").text, /12 stores checked/);
  assert.doesNotMatch($("changes").text, /Trial|Generated players folder/);
  const [back, share, swap] = $("actions").children;
  const originalRow = $("changes").querySelector(".change");
  $("changes").scrollTop = 19;
  share.onclick();
  await tick();
  assert.ok(dialog.open && overlay.open);
  assert.deepEqual(calls.at(-1), ["share-preview",{preview:"verified"}]);
  $("shareClose").onclick();
  assert.ok(dialog.open && !overlay.open);
  share.onclick();
  await tick();
  const save = $("shareBody").querySelector("button");
  assert.equal(save.disabled,false);
  $("shareBody").querySelector("input").value = "Team";
  failDownload = true;
  await save.onclick();
  assert.match($("shareBody").text, /Try again/);
  assert.ok(overlay.open && dialog.open && !save.disabled);
  failDownload = false;
  await save.onclick();
  assert.deepEqual(calls.at(-1), ["share",{preview:"verified"}]);
  assert.equal(files.length,1);
  assert.equal(files[0][0],"portable zip");
  assert.match(files[0][1],/^COD26-Team-.*\.zip$/);
  assert.ok(dialog.open && !overlay.open);
  assert.equal($("dialogTitle").textContent, "Config ready");
  assert.equal($("changes").querySelector(".change"), originalRow);
  assert.equal($("changes").scrollTop, 19);
  assert.equal($("actions").children[2], swap);
  assert.equal(run("changes.get(vertical)"), "2.96");
  assert.equal(run("flow.view"),"swapPanel");
  back.onclick();
  assert.equal(run("flow.view"), "editing");
  assert.equal(dialog.open, false);
  fail = true;
  run("review()");
  await $("actions").firstElementChild.onclick();
  assert.equal($("dialogTitle").textContent, "Verification failed");
  assert.deepEqual(actions(), ["Review changes"]);
  assert.equal(run("changes.get(vertical)"), "2.96");
  assert.equal(run("flow.panel"), null);
  fail = false;
  $("actions").firstElementChild.onclick();
  await $("actions").firstElementChild.onclick();
  await $("actions").children[2].onclick();
  assert.deepEqual(calls.at(-2), ["swap",{preview:"verified"}]);
  assert.equal($("dialogTitle").textContent, "Config swapped successfully");
  assert.deepEqual(actions(), ["Close app","Open folder","Back to settings"]);
  await $("actions").children[1].onclick();
  assert.deepEqual(calls.at(-1), ["open",{active:true}]);
  console.log("Passed automatic verification, Share overlay, failure recovery and post-Swap folder checks");
}
archiveList().then(configReady).catch(error => { console.error(error); process.exitCode = 1; });
