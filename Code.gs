// Bound Google Sheet script for the testing branch. GitHub Pages does not deploy this file.
const META = ["participantId","seq","role","status","lastQuestion","startedAt","updatedAt","studyVersion"];
const CONSUMER = [
  ["D02","Gender"],["D01","Age group"],["D03","Primary activity"],["U01","Used glue in last 12 months"],
  ["R01","First brand recalled"],["F01","Products recognised by photo (v8.3+), brands heard of in older versions"],
  ["L01","Last glue job"],["L09","Art/craft inspiration"],["L02","Materials joined"],["L03","Glue used"],["L07","Usual purchase"],
  ["L11","Why chosen"],["L12","How obtained"],["L13","First request in shop"],["L14","Who recommended it"],["L08","Other options considered"],["L05","Result of job"],
  ["U06","Why no glue use"],
  ["S1","Shoe story: action"],["S1why","Why cobbler"],["S1new","Why new pair"],["S1m","Fix method"],["S1p","Shoe glue pick"],["S1r","Shoe pick reason"],["S1alt","Shoe alternatives"],
  ["S2m","Dollhouse method"],["S2p","Dollhouse glue pick"],["S2r","Dollhouse pick reason"],["S2alt","Dollhouse alternatives"],
  ["F02","Last used Fevibond"],["F09","First came across Fevibond"],["F03","Materials on separate Fevibond job"],["F18","Confidence"],
  ["F07","Ever bought"],["F15","Where bought"],["F04","Times used in past year"],["F19","Used on that project"],
  ["F10","Last Fevibond use"],["F12","Why used"],["F05","Satisfaction"],["F14","Why stopped"],["F06","Why never tried"],
  ["F20","Separate pack recognition question (before v8.3)"],["F21","Recognition cue"],["F22","Help resolving uncertainty"],
  ["F23","Potential uses after prompt"],["F24","Where would look"],["F25","Reason for poor fit"],["F26","Materials for demonstration"],
  ["F27","Prior awareness of the Fevibond name"],["F28","First pack impression"],
  ["F30","First ever use"],["F31","Reason for returning"],["L15","Comparison on last job"],["W00","Would personally buy"],
  ["awarenessSegment","Prior recognition"],["usageSegment","Personal usage"],["purchaseSegment","Purchase history"],["consumerSegment","Awareness and use"],
  ["X04","Trial prompts in selected order"],["F13","Problem most worth avoiding"],["W01","Max price for three jobs"],["W02","Example priced"],["P04","Ideal glue: top 3"]
];
const RETAILER = [
  ["T01","Outlet"],["T02","Current stock"],["T03","Reason not stocked"],["T06","Stockouts"],
  ["T04","Fevibond requests"],["T05","Requested jobs"],["T09","Unfilled requests"],["T16","Substitute glue"],
  ["T07","Last customer task"],["T17","Share requesting a brand"],["T11","How customer asked"],
  ["T12","Requested brand"],["T13","Recommendation"],["T08","Reason for advice"],["T14","Outcome"],
  ["T15","Purchase"],["T18","Perceived reason for buying"],["T10","Stocking or selling incentive"]
];
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [["Consumers", CONSUMER], ["Retailers", RETAILER]].forEach(([name, cols]) => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow()) return;
    const headers = META.concat(cols.map(c => c[0]));
    if(headers.length>sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(),headers.length-sh.getMaxColumns());
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  });
  const book = ss.getSheetByName("Codebook") || ss.insertSheet("Codebook");
  book.clear();
  const rows = [["Column","Meaning"]].concat(CONSUMER,RETAILER);
  book.getRange(1, 1, rows.length, 2).setValues(rows);
}
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const p = JSON.parse(e.postData.contents);
    if (p.type === "audio") return reply(saveAudio(p));
    if (!/^EF-[a-z0-9-]{6,40}$/.test(p.participantId) || !p.answers) throw new Error("Bad request");
    const name = p.role === "retailer" ? "Retailers" : "Consumers";
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
    if (!sh) throw new Error("Run setup() first");
    const row = {};
    META.forEach(k => row[k] = p[k]);
    Object.keys(p.answers).forEach(k => {
      if (k !== "fieldworker" && k !== "deviceId" && !META.includes(k)) row[k] = [].concat(p.answers[k]).join(" | ");
    });
    // Swap recording IDs for Drive links when the file has already arrived.
    const links = audioLinks();
    Object.keys(row).forEach(k => { if (/_audio$/.test(k) && links[row[k]]) row[k] = links[row[k]]; });
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const added = Object.keys(row).filter(k => headers.indexOf(k) < 0);
    if (added.length) {
      headers.push(...added);
      if (headers.length > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]);
    let n = ids.indexOf(p.participantId) + 1;
    if (n && Number(sh.getRange(n, 2).getValue()) >= p.seq) return reply({ ok: true });
    if (!n) n = sh.getLastRow() + 1;
    if (n > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 1);
    sh.getRange(n, 1, 1, headers.length).setValues([headers.map(h => {
      const v = row[h] === undefined || row[h] === null ? "" : row[h];
      return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
    })]);
    return reply({ ok: true });
  } catch (err) { return reply({ ok: false, error: String(err) }); }
  finally { lock.releaseLock(); }
}

/* Voice answers: files go to one private Drive folder and are listed in the Audio tab. */
const AUDIO_FOLDER = "Survey audio answers";
const AUDIO_HEADERS = ["audioId","participantId","role","question","seconds","receivedAt","fileUrl","transcript"];
// Run once from the editor. It asks for Drive permission and creates the folder and tab.
function setupAudio() {
  console.log("Audio folder: " + audioFolder().getUrl());
  audioSheet();
}
function audioFolder() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("AUDIO_FOLDER_ID");
  if (id) {
    const saved = DriveApp.getFolderById(id);
    if (!saved.isTrashed()) return saved;
  }
  const folder = DriveApp.createFolder(AUDIO_FOLDER);
  props.setProperty("AUDIO_FOLDER_ID", folder.getId());
  return folder;
}
function audioSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName("Audio") || ss.insertSheet("Audio");
  if (!sh.getLastRow()) {
    sh.appendRow(AUDIO_HEADERS);
    sh.getRange(1, 1, 1, AUDIO_HEADERS.length).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}
function audioLinks() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Audio");
  const links = {};
  if (sh) sh.getDataRange().getValues().slice(1).forEach(r => links[r[0]] = r[6]);
  return links;
}
function saveAudio(p) {
  const types = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg" };
  if (!/^EF-[a-z0-9-]{6,40}$/.test(p.participantId) || !/^[A-Za-z0-9]{2,12}$/.test(p.question) ||
      !/^EF-[A-Za-z0-9-]{10,80}$/.test(p.audioId) || !types[p.mime] ||
      typeof p.data !== "string" || !p.data.length || p.data.length > 2000000) throw new Error("Bad audio");
  if (audioLinks()[p.audioId]) return { ok: true }; // a retry of a saved file
  const role = p.role === "retailer" ? "retailer" : "consumer";
  const name = [p.participantId, p.question, p.audioId.split("-").pop()].join("_") + "." + types[p.mime];
  const url = audioFolder().createFile(Utilities.newBlob(Utilities.base64Decode(p.data), p.mime, name)).getUrl();
  audioSheet().appendRow([p.audioId, p.participantId, role, p.question, Math.min(30, Number(p.seconds) || 0), new Date(), url, ""]);
  // If the answer row arrived first, replace its recording ID with the link.
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(role === "retailer" ? "Retailers" : "Consumers");
  if (sh && sh.getLastRow()) {
    const column = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].indexOf(p.question + "_audio") + 1;
    const n = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]).indexOf(p.participantId) + 1;
    if (column && n && sh.getRange(n, column).getValue() === p.audioId) sh.getRange(n, column).setValue(url);
  }
  return { ok: true };
}
function doGet() { return reply({ ok: true, message: "Survey backend is running" }); }
function reply(o) {return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
