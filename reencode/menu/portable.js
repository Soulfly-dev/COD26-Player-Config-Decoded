"use strict";
// Backups stay in the local archive. Import accepts whole folders and portable settings ZIPs.
// Imports apply only for settings the player leaves checked in the preview.
const FOLDER_LIMIT = 32 * 1024 * 1024;
function shareFileStamp(date = new Date()) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function cod26ExportLabel(label, date = new Date()) {
  const safe = String(label || "Share").replace(/[\\/:*?"<>|]/g, "").trim() || "Share";
  return "COD26-" + safe + "-" + shareFileStamp(date);
}
function cod26ZipName(label, date = new Date()) {
  return cod26ExportLabel(label, date) + ".zip";
}
function parseCod26ExportLabel(input) {
  const match = /^COD26-(.+)-\d{4}-\d{2}-\d{2}$/i.exec(String(input || "").trim().replace(/\.zip$/i, ""));
  return match ? match[1].replace(/[\\/:*?"<>|]/g, "").trim() : "";
}
function suggestedShareDownloadName() {
  return cod26ZipName("Share");
}
function suggestedBackupName() {
  return cod26ExportLabel("Backup");
}
function resolveBackupName(input) {
  const parsed = parseCod26ExportLabel(input);
  if (parsed) return parsed || "Backup";
  const trimmed = (input || "").trim();
  if (!trimmed) return "Backup";
  return trimmed.replace(/[\\/:*?"<>|]/g, "").trim().slice(0, 60) || "Backup";
}
function resolveShareDownloadName(input) {
  const trimmed = (input || "").trim();
  if (!trimmed) return suggestedShareDownloadName();
  if (/\.zip$/i.test(trimmed)) {
    const cleaned = trimmed.replace(/[\\/:*?"<>|]/g, "").replace(/^\.+/, "");
    return /\.zip$/i.test(cleaned) ? cleaned : cleaned + ".zip";
  }
  const parsed = parseCod26ExportLabel(trimmed);
  return cod26ZipName(parsed || trimmed);
}
function downloadFile(blob, filename) {
  const url = URL.createObjectURL(blob), link = el("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
async function fetchZip(path, body) {
  const answer = await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  if (!answer.ok) throw Error((await answer.json().catch(() => ({}))).error || "The editor did not return a ZIP.");
  const blob = await answer.blob();
  if (blob.type !== "application/zip") throw Error("The editor did not return a ZIP.");
  return blob;
}
async function downloadConfig(trial, target) {
  target.disabled = true;
  try {
    downloadFile(await fetchZip("download",{trial}), cod26ZipName("Generate"));
    target.textContent = "Download again";
  } catch (error) {
    $("changes").prepend(el("p","status bad",error.message));
  } finally { target.disabled = false; }
}
function checks(text, on, change) {
  const label = el("label","checkLine"), input = el("input");
  input.type = "checkbox";
  input.checked = on;
  input.onchange = change;
  label.append(input,el("span","",text));
  return {label,input};
}
function say(note, text, tone = "") {
  note.className = "status " + tone;
  note.textContent = text;
}
function nameFieldRow(input, action) {
  const row = el("div", "nameFieldRow");
  row.append(input, action);
  return row;
}
function backupDialog() {
  const name = el("input","textInput backupName"), note = el("p","status");
  name.type = "text";
  name.maxLength = 80;
  name.value = "";
  name.placeholder = suggestedBackupName();
  name.onfocus = () => { name.placeholder = ""; };
  name.onblur = () => { if (!name.value.trim()) name.placeholder = suggestedBackupName(); };
  name.setAttribute("aria-label","Name your backup");
  const save = button("Save backup", async () => {
    save.disabled = name.disabled = true;
    say(note,"Saving your players folder…");
    try {
      const saved = await api("backup",{name:resolveBackupName(name.value)});
      say(note,"Saved to the archive. Import lists it from now on.","ok");
      $("changes").append(facts([["Archive folder",saved.archive]]));
      const done = button("Done",() => $("dialog").close(),"primary");
      $("actions").replaceChildren(button("Open folder",() => api("reveal",{archive:saved.id})
        .catch(error => say(note,error.message,"bad"))), done);
      done.focus();
    } catch (error) {
      say(note,error.message,"bad");
      save.disabled = name.disabled = false;
    }
  }, "primary");
  name.onkeydown = e => { if (e.key === "Enter" && !save.disabled) save.click(); };
  modal("Back up settings", "Archives your settings as they were when the app was opened.");
  $("changes").append(el("div","label","Name your backup (Optional)"), nameFieldRow(name, save), note);
}
const PRIVACY_GROUPS = ["risky","unidentified"];
function settingCategories(id) {
  return MenuState.settingShareCategories(id, data?.pages, data?.extras, controls);
}
function categoryChip(spec, on, locked, toggle, ghost) {
  const label = el("label","filterOption tagChip" + (ghost ? " ghost" : ""));
  const input = el("input");
  input.type = "checkbox";
  input.checked = on;
  input.disabled = locked;
  input.onchange = () => toggle(spec.id, input.checked);
  label.style.setProperty("--tag", spec.color || "#8b9bb0");
  label.title = spec.label;
  label.append(input, document.createTextNode(spec.label));
  if (spec.count != null) label.append(el("span","filterCount",String(spec.count)));
  return label;
}
function privacyChip(id) {
  const spec = MenuState.TAGS[id], label = el("label","filterOption tagChip lockedOn");
  const input = el("input");
  input.type = "checkbox";
  input.checked = true;
  input.disabled = true;
  label.style.setProperty("--tag", spec.color);
  label.title = spec.meaning;
  label.append(input, document.createTextNode(spec.label));
  return label;
}
function setExclusion(state, id, on) {
  const at = state.exclusions.indexOf(id);
  if (on && at < 0) state.exclusions.push(id);
  if (!on && at >= 0) state.exclusions.splice(at, 1);
}
function exclusionPanel(state, onChange, opts = {}) {
  const {catalog = [], locked = []} = opts;
  const box = el("div","excludePanel");
  box.append(el("div","label","Excluded records"));
  const privacyRow = el("div","filterOptions");
  for (const id of PRIVACY_GROUPS) privacyRow.append(privacyChip(id));
  box.append(privacyRow);
  const groups = new Map();
  for (const spec of catalog) {
    const name = spec.group || spec.id.split("|")[0];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(spec);
  }
  const tabs = [...groups.keys()];
  if (!state.tab || !groups.has(state.tab)) state.tab = tabs[0] || "";
  const more = el("details","excludeMore");
  more.open = !!state.moreOpen;
  more.append(el("summary","","Would you like to add additional exclusions?"));
  if (tabs.length) {
    const inset = el("div","excludeMoreInset");
    const nav = el("div","excludeNav");
    for (let i = 0; i < tabs.length; i++) {
      if (i) nav.append(el("div","excludeNavDivider"));
      const name = tabs[i];
      const pick = button(name, () => { state.tab = name; state.moreOpen = true; onChange(); },
        name === state.tab ? "active" : "");
      if (name === state.tab) pick.setAttribute("aria-current","page");
      nav.append(pick);
    }
    const specs = groups.get(state.tab) || [];
    const excluded = new Set([...locked, ...state.exclusions]);
    const free = specs.filter(spec => !locked.includes(spec.id));
    const row = el("div","filterOptions");
    if (free.length > 1) {
      const allOn = free.every(spec => excluded.has(spec.id));
      const some = free.some(spec => excluded.has(spec.id));
      const all = categoryChip({id:state.tab, label:"All", color:"#8b9bb0"}, allOn, false, (_, on) => {
        for (const spec of free) setExclusion(state, spec.id, on);
        state.moreOpen = true;
        onChange();
      }, false);
      const input = all.querySelector("input");
      input.indeterminate = some && !allOn;
      input.setAttribute("aria-label","Leave out all " + state.tab);
      row.append(all);
    }
    for (const spec of specs) {
      const lockedOn = locked.includes(spec.id);
      row.append(categoryChip(spec, excluded.has(spec.id), lockedOn, (id, on) => {
        if (locked.includes(id)) return;
        setExclusion(state, id, on);
        state.moreOpen = true;
        onChange();
      }, false));
    }
    inset.append(nav, row);
    more.append(inset);
  }
  box.append(more);
  more.ontoggle = () => { state.moreOpen = more.open; };
  return box;
}
function shareDialog(panel = null) {
  const overlay = panel ? $("shareOverlay") : null;
  const body = overlay ? $("shareBody") : $("changes");
  let generation = 0, request;
  const n = panel ? panel.changes.length : changes.size, note = el("p","status"), summary = el("div","summary");
  const fileName = el("input","textInput backupName");
  fileName.type = "text";
  fileName.maxLength = 80;
  fileName.value = "";
  fileName.placeholder = suggestedShareDownloadName();
  fileName.onfocus = () => { fileName.placeholder = ""; };
  fileName.onblur = () => { if (!fileName.value.trim()) fileName.placeholder = suggestedShareDownloadName(); };
  fileName.setAttribute("aria-label","Name your share");
  const save = button("Download ZIP", async () => {
    save.disabled = true;
    say(note,"Preparing portable settings…");
    try {
      const zip = await fetchZip("share",request);
      if (overlay && (!overlay.open || !note.isConnected)) return;
      downloadFile(zip, resolveShareDownloadName(fileName.value));
      if (overlay) overlay.close();
      else say(note,"Have the intended recipient download this file. Import shared settings will automatically detect the file in their Downloads.","ok");
    } catch (error) {
      say(note,error.message,"bad");
    } finally {
      save.disabled = false;
    }
  },"primary");
  async function preview() {
    const token = ++generation;
    save.disabled = fileName.disabled = true;
    summary.textContent = "Checking settings…";
    say(note,"");
    try {
      request = panel ? {preview:panel.preview} :
        {changes:n ? MenuState.request(controls,changes,enabled) : null, exclusions:[]};
      const result = await api("share-preview",request);
      if (token !== generation || !summary.isConnected) return;
      const {standard=0, experimental=0, copy=0} = result.counts;
      summary.textContent = result.total + " settings in the ZIP · " + standard + " standard · " +
        experimental + " experimental · " + copy + " copied choices";
      save.disabled = fileName.disabled = !result.total;
      if (!result.total) say(note,"No compatible settings to share.","bad");
    } catch (error) {
      if (token === generation) {
        summary.textContent = "";
        say(note,error.message,"bad");
      }
    }
  }
  if (overlay) body.replaceChildren();
  else modal("Share settings", "");
  body.append(summary, el("div","label","Name your share (Optional)"), nameFieldRow(fileName, save), note);
  if (n) body.append(el("p","muted","Includes your " + n + " pending change" + (n === 1 ? "" : "s") + "."));
  if (overlay) overlay.showModal();
  preview();
}
const created = text => text ? text.slice(0,10) + " " + text.slice(11,16).replace("-",":") : "";
function archiveLabel(label) {
  const swap = /^before swap - (\d+) changes?/.exec(label);
  return swap ? "Before swap · " + swap[1] + (swap[1] === "1" ? " change" : " changes") : label;
}
async function sendZip(blob) {
  if (blob.size > FOLDER_LIMIT) throw Error("That file is too large for a players folder.");
  const response = await fetch("restore",{method:"POST",headers:{"Content-Type":"application/zip"},body:blob});
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(answer.error || "Invalid players folder.");
  return answer;
}
async function importDialog() {
  const note = el("p","status"), list = el("div","choices importZips");
  const file = el("input");
  file.type = "file";
  file.hidden = true;
  file.accept = ".zip";
  const choose = button("Choose ZIP…", () => file.click(), "importZipChoose");
  list.append(choose);
  modal("We found these valid configs", "");
  $("changes").append(list, file, note);
  async function run(what, work) {
    const buttons = $("changes").querySelectorAll("button");
    for (const b of buttons) b.disabled = true;
    say(note,"Checking " + what + "…");
    try {
      const result = await work();
      if ($("dialog").open && note.isConnected) importPreview(result);
    } catch (error) {
      if (note.isConnected) say(note,"Could not import. " + error.message,"bad");
    } finally { for (const b of buttons) b.disabled = false; }
  }
  file.onchange = () => {
    const chosen = file.files[0];
    file.value = "";
    if (chosen) run("the ZIP", () => sendZip(chosen));
  };
  try {
    const {files} = await api("import-downloads",{});
    if (!list.isConnected) return;
    const picks = files.map(entry => {
      const pick = button(entry.file, () => run("the ZIP", () => api("restore",{file:entry.file,source:entry.source})), "importZipPick");
      pick.append(el("span","meta",[entry.modified, entry.label].filter(Boolean).join(" · ")));
      return pick;
    });
    list.replaceChildren(...picks, choose);
  } catch (error) {
    if (list.isConnected) {
      list.replaceChildren(choose);
      say(note, error.message, "bad");
    }
  }
}
function importPreview(result) {
  const catalog = result.catalog || [];
  const locked = [...new Set(result.presets || [])];
  const state = {exclusions:[], tab:"", moreOpen: locked.length > 0};
  const trials = new Set(result.experimental || []);
  // Keep the preview anchored to the draft as it was when this ZIP opened.
  // The live draft changes on every toggle and cannot serve as the comparison baseline.
  const initialEnabled = enabled;
  const rows = Object.entries(result.values).filter(([id,v]) => v !== value(id)).map(([id,v]) => ({
    id, v, before:value(id), conflict:changed(id), incoming:controls[id].incoming,
    companion:controls[id].companion, categories:[...settingCategories(id)],
    picked:!changed(id) && !result.choices?.[id] && !trials.has(id)
  }));
  let visible, bulk;
  function refresh() {
    let useTrials = initialEnabled;
    for (const row of rows) {
      const {id, v} = row, c = controls[id], take = row.visible && row.picked;
      const next = take ? v : row.before;
      if (take && trials.has(id) && v !== c.current) useTrials = true;
      const incoming = take ? (result.choices?.[id] && {value:v, record:result.choices[id]}) : row.incoming;
      const companion = take ? (result.companions?.[id] && {value:v, flags:result.companions[id]}) : row.companion;
      if (incoming) c.incoming = incoming; else delete c.incoming;
      if (companion) c.companion = companion; else delete c.companion;
      if (take ? next !== c.current : row.conflict) changes.set(id, next);
      else changes.delete(id);
    }
    for (const {input, members} of bulk) {
      input.checked = members.every(row => row.picked);
      input.indeterminate = !input.checked && members.some(row => row.picked);
    }
    enabled = $("experimental").checked = useTrials;
    render(true);
  }
  function includeGroup(label, matches) {
    const members = visible.filter(row => !row.conflict && matches(row.id));
    if (!members.length) return;
    const group = checks("Include " + members.length + " " + label + " without conflicts",false,() => {
      for (const row of members) row.input.checked = row.picked = group.input.checked;
      refresh();
    });
    bulk.push({input:group.input, members});
    $("changes").append(group.label);
  }
  function draw() {
    const skip = new Set([...locked, ...state.exclusions]);
    visible = rows.filter(row => {
      row.visible = !row.categories.some(cat => skip.has(cat));
      return row.visible;
    });
    bulk = [];
    modal("Preview import", "");
    if (result.shared) {
      $("changes").append(el("p","summary",result.shared + " in the ZIP · " +
        Object.keys(result.values).length + " compatible · " + visible.length + " differences"));
    }
    $("dialog").classList.add("shareWide");
    if (catalog.length) $("changes").append(exclusionPanel(state, draw, {catalog, locked}));
    includeGroup("experimental changes", id => trials.has(id));
    includeGroup("copied choices", id => result.choices?.[id]);
    for (const item of visible) {
      const {id, v} = item;
      const {input} = checks("", item.picked, () => {
        item.picked = input.checked;
        refresh();
      });
      item.input = input;
      input.setAttribute("aria-label","Import " + pageName(id));
      const row = showChange(id, item.before, v, false);
      if (trials.has(id)) row.firstElementChild.append(el("span","meta","Experimental · opt in"));
      if (result.choices?.[id]) row.firstElementChild.append(el("span","meta","Copied choice"));
      if (result.companions?.[id]) row.firstElementChild.append(el("span","meta","Also copies the game's changed-setting flag"));
      if (item.conflict) row.classList.add("conflict");
      row.prepend(input);
    }
    if (result.omissions?.length) {
      const details = el("details","panelNote");
      details.append(el("summary","", "Differences left unchanged (" + result.omissions.length + ")"));
      for (const item of result.omissions) details.append(el("p","muted",item.field + " — " + item.reason));
      $("changes").append(details);
    }
    refresh();
  }
  draw();
}
