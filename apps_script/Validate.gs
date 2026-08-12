var DEMO = DEMO || {};
DEMO.Validate = (function () {
  function run() {
    var checks = [];
    function add(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }
    var C = DEMO.Config;
    var raw = C.sheet(C.SHEETS.RAW).getDataRange().getValues();
    add('raw_row_count', raw.length - 1 >= 12, String(raw.length - 1));
    add('raw_has_hash', raw.length > 1 && !!raw[1][10], '');
    var ev = C.sheet(C.SHEETS.EVENTS).getDataRange().getValues();
    var seen = {};
    var dups = 0;
    for (var i = 1; i < ev.length; i++) {
      if (ev[i][8] !== 'SUCCESS') continue;
      var k = ev[i][1] + '|' + ev[i][4];
      if (seen[k]) dups++;
      seen[k] = true;
    }
    add('no_duplicate_success', dups === 0, 'dups=' + dups);
    var hist = C.sheet(C.SHEETS.HISTORY).getDataRange().getValues();
    add('history_has_rows', hist.length > 1, String(hist.length - 1));
    var cfg = C.sheet(C.SHEETS.CONFIG).getDataRange().getDisplayValues();
    var blob = JSON.stringify(cfg).toLowerCase();
    add('no_api_key_in_config', blob.indexOf('api_key') < 0 && blob.indexOf('password') < 0, '');
    var ok = checks.every(function (c) { return c.ok; });
    var summary = checks.map(function (c) {
      return (c.ok ? 'PASS' : 'FAIL') + ' ' + c.name + ' ' + c.detail;
    }).join('\n');
    return { ok: ok, checks: checks, summary: summary };
  }
  return { run: run };
})();
