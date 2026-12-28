"use strict";
// Restore backup UI contract. Reads local menu sources only.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const menu = path.join(__dirname, "menu");
const menuJs = fs.readFileSync(path.join(menu, "menu.js"), "utf8");
const portable = fs.readFileSync(path.join(menu, "portable.js"), "utf8");
const html = fs.readFileSync(path.join(menu, "index.html"), "utf8");
const css = fs.readFileSync(path.join(menu, "menu.css"), "utf8");
const editor = fs.readFileSync(path.join(__dirname, "menu_editor.py"), "utf8");

assert.match(portable, /modal\("We found these valid configs"/);
assert.match(portable, /importZipPick/);
assert.match(portable, /importZipChoose/);
assert.doesNotMatch(portable, /button\("Back", importModes\)/);
assert.doesNotMatch(portable, /From your archive/);
assert.match(portable, /api\("import-downloads"/);
assert.match(portable, /api\("restore",\{file:entry\.file,source:entry\.source\}\)/);
assert.doesNotMatch(portable, /Choose players folder/);
assert.doesNotMatch(portable, /api\("restore",\{archive:entry\.id\}\)/);
assert.match(portable, /compatible settings/);
assert.doesNotMatch(portable, /Add to draft/);
assert.doesNotMatch(portable, /Choose another",importDialog\)/);
assert.match(html, /id="import"/);
console.log("Passed selective Import settings UI checks");

assert.match(menuJs, /Importing shared settings\?/);
assert.match(menuJs, /Restoring a personal config\?/);
assert.match(menuJs, /Import automatically ignores user and machine specific settings, additional exclusions may be selected\./);
assert.match(menuJs, /Restore your as-is backup with no exempt settings\./);
assert.match(css, /modePick\.importMode/);
assert.match(css, /modePick\.restoreMode/);
assert.match(menuJs, /Generate restoration trial|Generate trial/);
assert.match(menuJs, /Nothing is installed until you swap|stay unchanged until you swap|until you confirm Swap/);
assert.doesNotMatch(menuJs, /machine, user, account, format, provenance and integrity|this PC, Windows user, player account/);
assert.doesNotMatch(menuJs, /account folder, GPU, filename or archive location is not enough/);
assert.doesNotMatch(menuJs, /restore-backup[\s\S]{0,400}api\("swap"/);
assert.doesNotMatch(menuJs, /restore_backup[\s\S]{0,400}api\("swap"/);
console.log("Passed Restore backup eligibility and confirmation UI checks");

assert.match(menuJs, /Those stay as they are on this PC/);
assert.match(menuJs, /Use Import/);
console.log("Passed Restore backup fallback and account-safety UI checks");

assert.match(editor, /import-downloads/);
assert.match(editor, /restore-preview/);
assert.match(editor, /restore-backup/);
const previewCall = menuJs.includes('api("restore-preview"') ? "restore-preview"
  : menuJs.includes('api("preview_backup"') ? "preview_backup" : "";
const restoreCall = menuJs.includes('api("restore-backup"') ? "restore-backup"
  : menuJs.includes('api("restore_backup"') ? "restore_backup" : "";
assert.equal(previewCall, "restore-preview",
  "UI calls " + (previewCall || "no preview route") + ", backend exposes restore-preview");
assert.equal(restoreCall, "restore-backup",
  "UI calls " + (restoreCall || "no restore route") + ", backend exposes restore-backup");
console.log("Passed Restore backup route checks");
