// Bound Google Sheet script supplied for the v7 deployment. GitHub Pages does not deploy this file.
const META = ["participantId","seq","deviceId","fieldworker","role","status","lastQuestion","startedAt","updatedAt","studyVersion"];
const CONSUMER = [
  ["D02","Gender"],["D01","Age group"],["D00","Link to Jamshedpur"],["U01","Used glue in last 12 months"],
  ["R01","First brand recalled"],["F01","Brands heard of"],
  ["L01","Last glue job"],["L09","Art/craft inspiration"],["L02","Materials joined"],["L03","Glue used"],["L07","Who chose"],
  ["L11","Why chosen"],["L12","How obtained"],["L13","At the shop"],["L08","Other options considered"],["L05","Result of job"],
  ["U06","Why no glue use"],
  ["S1","Shoe story: action"],["S1why","Why cobbler"],["S1new","Why new pair"],["S1m","Fix method"],["S1p","Shoe glue pick"],["S1r","Shoe pick reason"],["S1alt","Shoe alternatives"],
  ["S2m","Scrapbook method"],["S2p","Scrapbook glue pick"],["S2r","Scrapbook pick reason"],["S2alt","Scrapbook alternatives"],
  ["F02","Last used Fevibond"],["F09","First came across Fevibond"],["F03","Materials expected to stick"],["F18","Confidence"],
  ["F07","Ever bought"],["F15","Where bought"],["F04","Times used in past year"],["F19","Used on that project"],
  ["F10","Last Fevibond use"],["F12","Why used"],["F05","Satisfaction"],["F14","Why stopped"],["F06","Why never tried"],
  ["X04","What would prompt a trial"],["F13","Biggest frustration"],["W01","Max price for 50 ml"],["P04","Ideal glue: top 3"]
];
const RETAILER = ["T01","T02","T03","T04","T05","T06","T07","T11","T12","T13","T08","T14","T15","T09","T10"].map(id => [id, id]);
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  [["Consumers", CONSUMER], ["Retailers", RETAILER]].forEach(([name, cols]) => {
    const sh = ss.getSheetByName(name) || ss.insertSheet(name);
    if (sh.getLastRow()) return;
    const headers = META.concat(cols.map(c => c[0]));
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
    sh.setFrozenRows(1);
  });
  const book = ss.getSheetByName("Codebook") || ss.insertSheet("Codebook");
  book.clear();
  const rows = [["Column","Meaning"]].concat(CONSUMER);
  book.getRange(1, 1, rows.length, 2).setValues(rows);
}
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const p = JSON.parse(e.postData.contents);
    if (!/^EF-[a-z0-9-]{6,40}$/.test(p.participantId) || !p.answers) throw new Error("Bad request");
    const name = p.role === "retailer" ? "Retailers" : "Consumers";
    const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
    if (!sh) throw new Error("Run setup() first");
    const row = {};
    META.forEach(k => row[k] = p[k]);
    Object.keys(p.answers).forEach(k => row[k] = [].concat(p.answers[k]).join(" | "));
    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const added = Object.keys(row).filter(k => headers.indexOf(k) < 0);
    if (added.length) {
      headers.push(...added);
      sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]);
    let n = ids.indexOf(p.participantId) + 1;
    if (n && Number(sh.getRange(n, 2).getValue()) >= p.seq) return reply({ ok: true });
    if (!n) n = sh.getLastRow() + 1;
    sh.getRange(n, 1, 1, headers.length).setValues([headers.map(h => {
      const v = row[h] === undefined || row[h] === null ? "" : row[h];
      return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
    })]);
    return reply({ ok: true });
  } catch (err) { return reply({ ok: false, error: String(err) }); }
  finally { lock.releaseLock(); }
}
function doGet() { return reply({ ok: true, message: "Survey backend is running" }); }
function reply(o) {return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);}
