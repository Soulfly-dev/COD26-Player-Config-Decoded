"use strict";
const assert = require("node:assert/strict");
const M = require("./menu/state.js");

const main = "g.cod26.1.0.b/1/AAA111@1/f32";
const pm = "g.cod26.pm.1.0.b/1/AAA111@1/f32";
const copy = "g.cod26.1.0.b/1/BBB222@0/string";
const controls = {
  [main]: {access: "EDIT", file: "g.cod26.1.0.b", section: 1, key: "AAA111@1", a: 1, b: 1, kind: "f32", confidence: "proven"},
  [pm]: {access: "EDIT", file: "g.cod26.pm.1.0.b", section: 1, key: "AAA111@1", a: 2, b: 2, kind: "f32", confidence: "proven"},
  [copy]: {access: "COPY ONLY", file: "g.cod26.1.0.b", section: 4, key: "BBB222@0", a: 0, b: 0, kind: "string",
    confidence: "candidate", donor: "x", trial: {basis: "test"}},
};
const page = {rid: "S001", tab: "Controller", subtab: "Aiming", section: "Aiming", label: "Axis",
  evidence: "menu-id", ids: [main]};
const mirror = {...page, tab: "Quick Settings"};
const hidden = {...page, rid: "O001", extra: true, label: "Hidden axis", ids: [main]};
const pages = [page, mirror, hidden];
const raw = [{ids: [pm], terms: [pm, "alias-name"].join(" ").toLowerCase()}];
const ctx = M.searchContext({developer: true, expanded: true, experimentalEnabled: false,
  favorites: [{occupied: true, ids: [main]}], changes: new Map([[main, "2"]])});
const pick = p => p.ids[0];

assert.equal(M.activeFilterCount(M.createFilters()), 0);
let filters = M.toggleFilter(M.createFilters(), "status", "editable");
filters = M.toggleFilter(filters, "status", "copy");
assert.equal(M.activeFilterCount(filters), 2);
assert.deepEqual(M.clearFilters(), {sets: {}});

assert.ok(M.pageMatchesQuery(page, "aim", controls));
assert.ok(M.pageMatchesQuery(page, "aaa111", controls));
assert.ok(!M.pageMatchesQuery(page, "missing", controls));

const aliasHit = M.search("alias-name", pages, raw, controls);
assert.equal(aliasHit.length, 1);
assert.equal(aliasHit[0].ids[0], pm);

const deduped = M.composeRows({query: "axis", filters: M.createFilters(), sourcePages: [page, mirror],
  searchPages: [page, mirror], raw, controls, ctx, pickId: pick});
assert.equal(deduped.length, 1);

const bothStores = M.composeRows({query: "", filters: M.toggleFilter(M.createFilters(), "store", "PM"),
  sourcePages: [page, {...page, ids: [pm]}], searchPages: pages, raw, controls, ctx, pickId: pick});
assert.equal(bothStores.length, 1);
assert.equal(bothStores[0].id, pm);

const andFilters = M.composeRows({query: "", filters: {sets: {status: ["editable"], device: ["controller"]}},
  sourcePages: [page], searchPages: pages, raw, controls, ctx, pickId: pick});
assert.equal(andFilters.length, 1);

const orWithin = M.matchesFilters(page, main, controls, ctx, {sets: {status: ["editable", "copy"]}});
assert.equal(orWithin, true);

const modifiedOnly = M.composeRows({query: "", filters: M.toggleFilter(M.createFilters(), "status", "modified"),
  sourcePages: [page], searchPages: pages, raw, controls, ctx, pickId: pick});
assert.equal(modifiedOnly.length, 1);

const hiddenOnly = M.composeRows({query: "", filters: M.toggleFilter(M.createFilters(), "status", "hidden"),
  sourcePages: pages, searchPages: pages, raw, controls, ctx, pickId: pick});
assert.equal(hiddenOnly.length, 1);
assert.ok(hiddenOnly[0].page.extra);

const recordFilter = M.composeRows({query: "", filters: {sets: {record: [pm]}},
  sourcePages: [{...page, ids: [main, pm]}], searchPages: pages, raw, controls, ctx, pickId: pick});
assert.equal(recordFilter.length, 1);
assert.equal(recordFilter[0].id, pm);

assert.deepEqual(M.request(controls, new Map([[main, "9"]])), {edits: {[main]: "9"}, copies: []});
assert.throws(() => M.request(controls, new Map([[copy, "y"]])));

console.log("Passed filter selection, search alias, dedupe and permission checks");

// Filters run before duplicates are dropped, so a Quick Settings copy cannot hide the matching row.
{
  const rows = (filters, query = "") => M.composeRows({query, filters: {sets: filters}, sourcePages: [mirror, page],
    searchPages: [mirror, page], raw: [], controls, ctx: {...ctx, developer: false}, pickId: pick}).map(r => r.page.tab);
  assert.deepEqual(rows({category: ["Controller"]}), ["Controller"]);
  assert.deepEqual(rows({category: ["Controller"]}, "axis"), ["Controller"]);
  assert.deepEqual(rows({status: ["favorite"]}), ["Controller"]);
  assert.deepEqual(rows({status: ["pinned"]}), ["Quick Settings"]);
  assert.deepEqual(rows({category: ["Controller", "Audio"], status: ["editable"]}), ["Controller"]);
  assert.deepEqual(rows({category: ["Audio"], status: ["editable"]}), []);
  // Starring a setting must not move its search result out of its home page.
  assert.deepEqual(rows({}, "axis"), ["Controller"]);
  assert.deepEqual(rows({}, "quick settings"), ["Quick Settings"]);
  // "In Quick Settings" follows the page, including the user's stars and removals.
  const pinned = quickIds => M.composeRows({query: "", filters: {sets: {status: ["pinned"]}}, sourcePages: [mirror, page],
    searchPages: [mirror, page], raw: [], controls, pickId: pick, ctx: M.searchContext({developer: false, quickIds,
      favorites: [{occupied: true, ids: [main]}]})}).map(r => r.page.tab);
  assert.deepEqual(pinned([main]), ["Quick Settings"]);
  assert.deepEqual(pinned([]), []);
}
// Choosing a page narrows its category; clearing the last page widens it again.
{
  const pickOf = f => f.sets.category;
  let f = M.toggleCategory(M.createFilters(), "Graphics");
  assert.deepEqual(pickOf(f), ["Graphics"]);
  f = M.toggleCategory(f, "Graphics|Quality");
  assert.deepEqual(pickOf(f), ["Graphics|Quality"]);
  f = M.toggleCategory(M.toggleCategory(f, "Audio"), "Graphics|View");
  assert.deepEqual(pickOf(f), ["Graphics|Quality", "Audio", "Graphics|View"]);
  f = M.toggleCategory(M.toggleCategory(f, "Graphics|View"), "Graphics|Quality");
  assert.deepEqual(pickOf(f), ["Audio", "Graphics"]);
  f = M.toggleCategory(M.toggleCategory(f, "Graphics|Quality"), "Graphics");
  assert.deepEqual(pickOf(f), ["Audio"]);
  assert.deepEqual(M.toggleCategory(f, "Audio"), {sets: {}});
}
// Technical filters exist only with Developer details, and every earlier filter is still offered.
{
  const groups = options => [...new Set(options.map(o => o.group))];
  assert.deepEqual(groups(M.normalFilterOptions(pages)), ["category", "device", "status"]);
  assert.deepEqual(groups(M.developerFilterOptions(pages, controls)),
    ["category", "device", "status", "store", "scope", "type", "confidence", "access"]);
  assert.deepEqual(M.normalFilterOptions(pages).filter(o => o.group === "status").map(o => o.value).sort(),
    ["copy", "editable", "experimental", "favorite", "hidden", "modified", "pinned", "readonly"]);
  assert.deepEqual(M.dropTechnicalFilters({sets: {status: ["copy"], store: ["PM"], record: [pm], access: ["donor"]}}),
    {sets: {status: ["copy"]}});
  assert.equal(M.filterChipLabel("category", "Graphics|Quality"), "Graphics · Quality");
  assert.equal(M.filterChipLabel("store", "PM"), "Store: PM");
}
console.log("Passed page-wide filtering, category narrowing and technical filter checks");

// Run the real scripts, including start(), against the ids that index.html actually has.
{
  const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
  const read = name => fs.readFileSync(path.join(__dirname, "menu", name), "utf8");
  const html = read("index.html");
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]));
  const element = () => ({dataset: {}, style: {}, children: [], classList: {add() {}, remove() {}, toggle() {}, contains: () => false},
    listeners: {}, append() {}, prepend() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {}, focus() {},
    addEventListener(type, run) { this.listeners[type] = run; }, contains: () => false,
    querySelector: () => element(), querySelectorAll: () => [element(), element()]});
  const nodes = new Map([...ids].map(id => [id, element()])), missing = [];
  const document = {...element(), body: element(), activeElement: null, createElement: element, createElementNS: element,
    createTextNode: text => ({textContent: text}),
    getElementById(id) { if (!nodes.has(id)) missing.push(id); return nodes.get(id) || null; }};
  const context = vm.createContext({document, window: element(), console, setTimeout: () => 0, clearTimeout() {},
    fetch: () => new Promise(() => {}), Option: function () {}, location: {href: "http://127.0.0.1/"}});
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(scripts, ["state.js", "display.js", "portable.js", "menu.js"]);
  vm.runInContext(scripts.map(read).join("\n;\n"), context);
  assert.deepEqual(missing, []);
  for (const id of ["filterToggle", "clearFilters", "closeAdvanced", "search", "dev", "experimental", "hiddenSettings"])
    assert.ok(Object.keys(nodes.get(id)).some(k => /^on/.test(k)), id + " has no handler");
  // Every literal lookup must exist too, including the ones only later screens reach.
  const js = scripts.map(read).join("\n"), made = new Set([...js.matchAll(/\.id\s*=\s*"([^"]+)"/g)].map(m => m[1]));
  const wanted = [...new Set([...js.matchAll(/\$\("([^"]+)"\)/g)].map(m => m[1]))];
  assert.deepEqual(wanted.filter(id => !ids.has(id) && !made.has(id)), []);
  assert.ok(!wanted.includes("filter"));
  // The filter control belongs to the search bar. The page body keeps only the hidden chip row.
  const search = html.slice(html.indexOf('<div class="search">'), html.indexOf('<button id="review">'));
  for (const id of ["search", "filterToggle", "filterActive", "filterPanel"]) assert.ok(search.includes('id="' + id + '"'), id);
  assert.match(html, /<div id="filterBar" class="filterBar" hidden>/);
  assert.match(html, /<button id="closeAdvanced"[^>]*hidden>×<\/button><\/div>/);
}
console.log("Passed start() against index.html and search bar filter markup");
