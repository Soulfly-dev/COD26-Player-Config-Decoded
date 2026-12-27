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