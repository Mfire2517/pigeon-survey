/**
 * Pigeon Count — survey backend (Google Apps Script, bound to a Google Sheet)
 * Open-source citizen-science survey: how urban is your area, and how many pigeons do you see?
 *
 * Files in this project:  Code.gs (this file), Index.html (survey), Results.html (your private dashboard)
 *
 * After deploying as a Web app:
 *   Survey (put this in the QR code):  <web app URL>
 *   Your results dashboard:            <web app URL>?page=results&key=RESULTS_KEY
 */

// REQUIRED: change this to your own secret word before deploying.
// Only people who have it can open the results page. Never commit your real key to GitHub.
const RESULTS_KEY = 'CHANGE-ME';

// Edit this list to use the survey in another city (also edit the same list in Index.html and Results.html).
// Keep the last entry as the "outside the area" option.

const SHEET_NAME = 'Responses';
const SUMMARY_NAME = 'Summary';
const BOROUGHS = ['Manhattan', 'Brooklyn', 'Queens', 'The Bronx', 'Staten Island', 'Outside NYC'];
const HEADERS = ['Timestamp', 'Borough', 'ZIP code', 'City / state (if outside NYC)',
                 'Pigeons per day (number)', 'Pigeons per day (as answered)', 'Urban rating (1-10)'];

/* ---------------- Web app pages ---------------- */

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.page === 'results') {
    if (RESULTS_KEY === 'CHANGE-ME') {
      return HtmlService.createHtmlOutput(
        '<p style="font-family:sans-serif;padding:2rem;color:#444">Set RESULTS_KEY in Code.gs first.</p>')
        .setTitle('Pigeon Count');
    }
    if (p.key !== RESULTS_KEY) {
      return HtmlService.createHtmlOutput(
        '<p style="font-family:sans-serif;padding:2rem;color:#444">This page is private.</p>')
        .setTitle('NYC Pigeon Count');
    }
    const t = HtmlService.createTemplateFromFile('Results');
    t.key = RESULTS_KEY;
    t.appUrl = ScriptApp.getService().getUrl();
    t.sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
    return t.evaluate()
      .setTitle('NYC Pigeon Count — Results')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('NYC Pigeon Count')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ---------------- Called by the survey page ---------------- */

function submitResponse(data) {
  data = data || {};
  const pigeons = Math.round(Number(data.pigeons));
  const urban = Math.round(Number(data.urban));
  const borough = String(data.borough || '');
  const zip = String(data.zip || '').trim();
  let place = borough === 'Outside NYC' ? String(data.place || '').trim().slice(0, 80) : '';

  if (!(pigeons >= 0 && pigeons <= 100)) throw new Error('Pigeon count is out of range.');
  if (!(urban >= 1 && urban <= 10)) throw new Error('Urban rating must be 1-10.');
  if (BOROUGHS.indexOf(borough) === -1) throw new Error('Please choose where you live.');
  if (zip && !/^\d{5}$/.test(zip)) throw new Error('ZIP code should be 5 digits.');
  if (/^[=+\-@]/.test(place)) place = "'" + place; // stop spreadsheet formula injection

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sheet = ensureSheets_();
    sheet.appendRow([new Date(), borough, zip, place,
                     pigeons, pigeons >= 100 ? '100+' : String(pigeons), urban]);
    SpreadsheetApp.flush();

    // Small "you vs. your neighbors" stat for the thank-you screen
    const rows = readRows_(sheet);
    const same = rows.filter(function (r) { return r.borough === borough; });
    const avg = same.reduce(function (s, r) { return s + r.pigeons; }, 0) / same.length;
    return { ok: true, total: rows.length, boroughCount: same.length,
             boroughAvg: Math.round(avg * 10) / 10 };
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Called by the results page ---------------- */

function getResults(key) {
  if (RESULTS_KEY === 'CHANGE-ME' || key !== RESULTS_KEY) throw new Error('Not allowed.');
  const sheet = ensureSheets_();
  return { rows: readRows_(sheet), updated: new Date().toISOString() };
}

/* ---------------- Sheet helpers ---------------- */

function readRows_(sheet) {
  const last = sheet.getLastRow();
  if (last < 2) return [];
  const values = sheet.getRange(2, 1, last - 1, HEADERS.length).getValues();
  return values.filter(function (v) { return v[1] !== ''; }).map(function (v) {
    return {
      time: v[0] instanceof Date ? v[0].toISOString() : String(v[0]),
      borough: String(v[1]),
      zip: String(v[2]).replace(/^'/, ''),
      place: String(v[3]),
      pigeons: Number(v[4]),
      urban: Number(v[6])
    };
  });
}

/** Creates the Responses + Summary sheets (with charts) the first time. Safe to run any time. */
function setup() { ensureSheets_(); }

function ensureSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME, 0);
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
      .setFontWeight('bold').setBackground('#e8efe3');
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1, HEADERS.length, 170);
    sheet.getRange('A:A').setNumberFormat('yyyy-mm-dd h:mm am/pm');
    sheet.getRange('C:C').setNumberFormat('@');
  }
  if (!ss.getSheetByName(SUMMARY_NAME)) buildSummary_(ss);
  return sheet;
}

function buildSummary_(ss) {
  const s = ss.insertSheet(SUMMARY_NAME, 1);
  const R = SHEET_NAME + '!';
  s.getRange('A1:D1').setValues([['Borough', 'Responses', 'Avg pigeons per day', 'Avg urban rating (1-10)']])
    .setFontWeight('bold').setBackground('#e8efe3');
  BOROUGHS.forEach(function (b, i) {
    const r = i + 2;
    s.getRange(r, 1, 1, 4).setFormulas([[
      '="' + b + '"',
      '=COUNTIF(' + R + 'B:B,A' + r + ')',
      '=IFERROR(ROUND(AVERAGEIF(' + R + 'B:B,A' + r + ',' + R + 'E:E),1),"")',
      '=IFERROR(ROUND(AVERAGEIF(' + R + 'B:B,A' + r + ',' + R + 'G:G),1),"")'
    ]]);
  });
  s.getRange('A9').setValue('Total responses').setFontWeight('bold');
  s.getRange('B9').setFormula('=COUNTA(' + R + 'B2:B)');
  s.getRange('A10').setValue('Correlation r (urban rating vs pigeons)').setFontWeight('bold');
  s.getRange('B10').setFormula('=IFERROR(ROUND(CORREL(' + R + 'G2:G,' + R + 'E2:E),2),"needs more data")');
  s.setColumnWidth(1, 260); s.setColumnWidths(2, 3, 170);

  const colors = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300'];
  s.insertChart(s.newChart().asPieChart()
    .addRange(s.getRange('A1:B7'))
    .setOption('title', 'Responses by borough')
    .setOption('colors', colors)
    .setOption('pieSliceText', 'percentage')
    .setPosition(1, 6, 0, 0).build());
  s.insertChart(s.newChart().asColumnChart()
    .addRange(s.getRange('A1:A7')).addRange(s.getRange('C1:C7'))
    .setOption('title', 'Average pigeons seen per day, by borough')
    .setOption('legend', { position: 'none' })
    .setOption('colors', ['#2a78d6'])
    .setPosition(20, 6, 0, 0).build());
  const resp = ss.getSheetByName(SHEET_NAME);
  s.insertChart(s.newChart().asScatterChart()
    .addRange(resp.getRange('G1:G')).addRange(resp.getRange('E1:E'))
    .setOption('title', 'Urban rating (x) vs pigeons per day (y)')
    .setOption('legend', { position: 'none' })
    .setOption('trendlines', { 0: { type: 'linear', showR2: true, visibleInLegend: true } })
    .setOption('colors', ['#2a78d6'])
    .setPosition(39, 6, 0, 0).build());
}
