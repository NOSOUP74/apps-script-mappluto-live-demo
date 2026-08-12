var DEMO = DEMO || {};
DEMO.Crm = (function () {
  function moveSelectedNext() {
    var sh = SpreadsheetApp.getActiveSheet();
    if (sh.getName() !== DEMO.Config.SHEETS.CRM) {
      return { ok: false, error: 'Select a row on CRM PIPELINE tab' };
    }
    var row = sh.getActiveRange().getRow();
    if (row < 2) return { ok: false, error: 'Select a data row' };
    var pid = String(sh.getRange(row, 1).getValue());
    var cur = String(sh.getRange(row, 5).getValue());
    var stages = DEMO.Config.STAGES;
    var idx = stages.indexOf(cur);
    if (idx < 0) return { ok: false, error: 'Unknown stage ' + cur };
    if (idx >= stages.length - 1) return { ok: false, error: 'Already at Meeting' };
    var neu = stages[idx + 1];
    var user = Session.getActiveUser().getEmail() || 'demo_user';
    // Never store real contact in demo docs; runtime may be blank in anonymous
    if (user.indexOf('@') >= 0) user = 'sheet_user';
    var now = new Date().toISOString();
    DEMO.Config.sheet(DEMO.Config.SHEETS.HISTORY).appendRow([
      'ST_' + Utilities.getUuid().slice(0, 8),
      pid, cur, neu, now, user, 'Advance ' + cur + ' → ' + neu
    ]);
    sh.getRange(row, 5).setValue(neu);
    sh.getRange(row, 6).setValue(now);
    DEMO.Views.refreshAll();
    return { ok: true, old: cur, new: neu, property_id: pid };
  }

  return { moveSelectedNext: moveSelectedNext };
})();
