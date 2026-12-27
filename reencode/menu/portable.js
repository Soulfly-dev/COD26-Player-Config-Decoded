"use strict";
// Backups live in the editor's archive. Imports are whole players folders, shares are filtered exports.
// Imports leave the draft untouched until the player accepts a diff.
const FOLDER_LIMIT = 32 * 1024 * 1024, SYSTEM = "s.1.0.cod26.txt";
function downloadFile(blob, name) {
  const url = URL.createObjectURL(blob), link = el("a");
  link.href = url;
  link.download = "COD26-" + name + "-" + new Date().toISOString().slice(0,19).replaceAll(":","-") + ".zip";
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
    downloadFile(await fetchZip("download",{trial}), live() ? "Players" : "Config");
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
function backupDialog() {
  const name = el("input","textInput"), note = el("p","status");
  name.type = "text";
  name.maxLength = 60;
  name.value = "Backup";
  name.setAttribute("aria-label","Backup name");
  const save = button("Save backup", async () => {
    save.disabled = name.disabled = true;
    say(note,"Saving your players folder…");
    try {
      const saved = await api("backup",{name:name.value});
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
  modal("Back up settings", "Saves a copy of your whole players folder to the editor's archive, as it was when " +
    "the editor retrieved it. Pending changes are not included.", [button("Cancel", () => $("dialog").close()),save]);
  $("changes").append(el("div","label","Backup name"), name, note);
  name.focus();
  name.select();
}
function shareDialog() {
  const n = changes.size, note = el("p","status");
  const pending = checks(n ? "Include my " + n + " pending change" + (n === 1 ? "" : "s") : "No pending changes", n > 0);
  pending.input.disabled = !n;
  const save = button("Download ZIP", async () => {
    save.disabled = true;
    say(note,"Preparing portable settings…");
    try {
      const body = {changes:pending.input.checked ? MenuState.request(controls,changes,enabled) : null};
      downloadFile(await fetchZip("share",body),"COD26-Settings");
      say(note,"Downloaded. Review the ZIP before sharing.","ok");
    } catch (error) { say(note,error.message,"bad"); }
    finally { save.disabled = false; }
  },"primary");
  modal("Share settings", "Downloads a ZIP of supported menu settings. Another player can preview and select " +
    "changes in Import settings. Use Backup for a full copy.",
    [button("Cancel",() => $("dialog").close()), save]);
  $("changes").append(el("p","summary","ZIP · Validated settings only"), pending.label,
    el("p","panelNote","Excludes device, account and game state, free text, copied choices, experimental-only " +
      "values, keybinds, presets and unidentified records. Pending changes follow the same rules."),
    note);
  save.focus();
}
const created = text => text ? text.slice(0,10) + " " + text.slice(11,16).replace("-",":") : "";
function archiveLabel(label) {
  const swap = /^before swap - (\d+) changes?/.exec(label);
  return swap ? "Before swap · " + swap[1] + (swap[1] === "1" ? " change" : " changes") : label;
}
async function folderZip(files) {
  if (files.length > 5000 || files.reduce((n,f) => n + f.size,0) > FOLDER_LIMIT) {
    throw Error("That folder is too large for a players folder.");
  }
  const entries = await Promise.all(files.map(async f =>
    [f.webkitRelativePath || f.name, new Uint8Array(await f.arrayBuffer())]));
  return new Blob(MenuState.zip(entries),{type:"application/zip"});
}
async function sendZip(blob) {
  if (blob.size > FOLDER_LIMIT) throw Error("That file is too large for a players folder.");
  const response = await fetch("restore",{method:"POST",headers:{"Content-Type":"application/zip"},body:blob});
  const answer = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(answer.error || "Invalid players folder.");
  return answer;
}
async function importDialog() {
  const note = el("p","status"), list = el("div","choices");
  const folder = el("input"), file = el("input");
  for (const input of [folder,file]) {
    input.type = "file";
    input.hidden = true;
  }
  folder.webkitdirectory = true;
  file.accept = ".zip";
  const own = el("div","ownFiles");
  own.append(button("Choose players folder…",() => folder.click()), button("Choose ZIP…",() => file.click()));
  modal("Import settings", "Choose a settings ZIP, backup or whole players folder. Only compatible menu " +
    "settings enter your draft, and you review each change first. Values the game writes itself always keep " +
    "yours. From another PC, devices, resolution and features your GPU lacks keep yours too.", [button("Cancel",() => $("dialog").close())]);
  $("changes").append(el("div","label","From your archive"), list, el("div","label","From your own files"), own,
    el("p","muted footnote","Use a Share settings ZIP, or a players folder (optionally zipped). " +
      "A players folder must hold " + SYSTEM + " and an account folder."), folder, file, note);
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
  folder.onchange = () => {
    const files = [...folder.files];
    folder.value = "";
    if (files.length) run("the folder", async () => sendZip(await folderZip(files)));
  };
  file.onchange = () => {
    const chosen = file.files[0];
    file.value = "";
    if (chosen) run("the ZIP", () => sendZip(chosen));
  };
  if (!live()) {
    list.append(el("p","muted","The archive is available when the editor opens your live settings."));
    return;
  }
  list.append(el("p","muted","Loading backups…"));
  try {
    const {archives} = await api("archives",{});
    if (!list.isConnected) return;
    list.replaceChildren(...archives.map(entry => {
      const pick = button(archiveLabel(entry.label), () => run("the backup", () => api("restore",{archive:entry.id})));
      pick.append(el("span","meta",[created(entry.created),
        entry.current ? "This account" : MenuState.accountName("",entry.accounts[0])].filter(Boolean).join(" · ")));
      return pick;
    }));
    if (!archives.length) list.append(el("p","muted","No backups yet. Use Back up to save one."));
  } catch (error) {
    if (list.isConnected) list.replaceChildren(el("p","status bad",error.message));
  }
}
function importPreview(result) {
  const entries = Object.entries(result.values).filter(([id,v]) => v !== value(id));
  const choices = new Map();
  const apply = button("Add to draft",() => {
    for (const [id,v] of entries) {
      if (!choices.get(id).checked) continue;
      if (result.choices?.[id]) controls[id].incoming = {value:v, record:result.choices[id]};
      else delete controls[id].incoming;
      if (result.companions?.[id]) controls[id].companion = {value:v, flags:result.companions[id]};
      else delete controls[id].companion;
      if (controls[id].current === v) changes.delete(id); else changes.set(id,v);
    }
    render(true);
    review();
  },"primary");
  function refresh() {
    const n = [...choices.values()].filter(input => input.checked).length;
    apply.textContent = "Add to draft (" + n + ")";
    apply.disabled = !n;
  }
  const savedCount = entries.filter(([id]) => result.choices?.[id]).length;
  modal("Preview import", (entries.length ? entries.length + " differences. Conflicting drafts start unchecked." :
    (Object.keys(result.values).length ? "All compatible settings already match." : "No compatible settings.")) + " Values the game writes itself keep yours.",
    [button("Choose another",importDialog),apply]);
  for (const [title,text] of MenuState.importNotes(result)) $("changes").append(el("div","label",title),el("p","muted",text));
  if (result.omissions?.length) {
    const details = el("details","panelNote");
    details.append(el("summary","", "Differences left unchanged (" + result.omissions.length + ")"));
    for (const item of result.omissions) details.append(el("p","muted",item.field + " — " + item.reason));
    $("changes").append(details);
  }
  if (savedCount) {
    const all = checks("Include " + savedCount + " copied choices without conflicts",false,() => {
      for (const [id,input] of choices) if (result.choices?.[id] && !changed(id)) input.checked = all.input.checked;
      refresh();
    });
    $("changes").append(el("p","panelNote","Only include copied choices from a trusted source. The game may reject these values."),all.label);
  }
  for (const [id,v] of entries) {
    const {input} = checks("",!changed(id) && !result.choices?.[id],refresh);
    input.setAttribute("aria-label","Import " + pageName(id));
    const row = showChange(id, value(id), v, false);
    if (result.choices?.[id]) row.firstElementChild.append(el("span","meta","Copied choice"));
    if (result.companions?.[id]) row.firstElementChild.append(el("span","meta","Also copies the game's changed-setting flag"));
    if (changed(id)) row.classList.add("conflict");
    row.prepend(input);
    choices.set(id,input);
  }
  refresh();
}
