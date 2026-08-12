/**
 * Google Sheets CRM Demo — Apps Script entry (bound to Sheet).
 * Fictional proposal demonstration. Not previous paid client work.
 * No API keys or personal contact data.
 */
var DEMO = DEMO || {};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('CRM Tools')
    .addItem('Initialize Demo', 'menuInitializeDemo')
    .addItem('Run Enrichment Pass (fixtures)', 'menuRunEnrichmentPass')
    .addItem('Resume Failed/Missing Records (fixtures)', 'menuResumeFailed')
    .addItem('Run LIVE MapPLUTO Test (UrlFetchApp)', 'menuRunLivePluto')
    .addItem('Resume LIVE Failed/Missing', 'menuResumeLive')
    .addItem('Validate LIVE Integration', 'menuValidateLive')
    .addItem('Refresh Current Views', 'menuRefreshViews')
    .addItem('Validate Demo (fixtures)', 'menuValidateDemo')
    .addItem('Move Selected Record to Next Stage', 'menuMoveNextStage')
    .addToUi();
}

function menuInitializeDemo() {
  withLock_(function () {
    DEMO.Init.initializeDemo();
    SpreadsheetApp.getUi().alert('Demo initialized. RAW SOURCE is protected/immutable.');
  });
}

function menuRunEnrichmentPass() {
  withLock_(function () {
    var r = DEMO.Enrichment.runPass({ resume: false });
    SpreadsheetApp.getUi().alert('Enrichment pass: ' + JSON.stringify(r));
  });
}

function menuResumeFailed() {
  withLock_(function () {
    var r = DEMO.Enrichment.runPass({ resume: true });
    SpreadsheetApp.getUi().alert('Resume pass: ' + JSON.stringify(r));
  });
}

function menuRefreshViews() {
  withLock_(function () {
    DEMO.Views.refreshAll();
    SpreadsheetApp.getUi().alert('Views refreshed.');
  });
}

function menuValidateDemo() {
  var v = DEMO.Validate.run();
  SpreadsheetApp.getUi().alert(v.ok ? 'VALIDATION PASS' : 'VALIDATION FAIL\n' + v.summary);
}

function menuMoveNextStage() {
  withLock_(function () {
    var r = DEMO.Crm.moveSelectedNext();
    SpreadsheetApp.getUi().alert(JSON.stringify(r));
  });
}

function menuRunLivePluto() {
  withLock_(function () {
    var r = DEMO.LiveApi.runLivePlutoTest({});
    SpreadsheetApp.getUi().alert('LIVE MapPLUTO: ' + JSON.stringify(r).slice(0, 1500));
  });
}

function menuResumeLive() {
  withLock_(function () {
    var r = DEMO.LiveApi.resumeFailedLiveRequests();
    SpreadsheetApp.getUi().alert('LIVE resume: ' + JSON.stringify(r).slice(0, 1500));
  });
}

function menuValidateLive() {
  var v = DEMO.LiveApi.validateLiveIntegration();
  SpreadsheetApp.getUi().alert(v.ok ? 'LIVE VALIDATION PASS\n' + v.summary : 'LIVE VALIDATION FAIL\n' + v.summary);
}

/** LockService wrapper — prevents overlapping runs. */
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    SpreadsheetApp.getUi().alert('Another run holds the lock. Try again.');
    return;
  }
  try {
    fn();
  } finally {
    lock.releaseLock();
  }
}
