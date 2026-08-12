var DEMO = DEMO || {};
DEMO.Views = (function () {
  function refreshAll() {
    refreshCurrent_();
    refreshActive_();
    syncCrmFromHistory_();
  }

  function refreshCurrent_() {
    var C = DEMO.Config;
    var raw = C.sheet(C.SHEETS.RAW).getDataRange().getValues();
    var ev = C.sheet(C.SHEETS.EVENTS).getDataRange().getValues();
    var map = {};
    for (var i = 1; i < raw.length; i++) {
      if (!raw[i][0]) continue;
      map[raw[i][0]] = {
        property_id: raw[i][0],
        bbl: raw[i][2],
        bin: raw[i][3],
        address: raw[i][4],
        borough: raw[i][5],
        owner_source: raw[i][6],
        hpd_violations: '',
        pluto_landuse: '',
        ll84_eui: '',
        dob_jobs_open: '',
        enrichment_flags: '',
        last_enrichment_ts: ''
      };
    }
    var flags = {};
    for (var j = 1; j < ev.length; j++) {
      var sid = ev[j][1];
      if (!map[sid]) continue;
      map[sid].last_enrichment_ts = ev[j][7];
      var st = ev[j][8];
      var api = ev[j][4];
      if (st !== 'SUCCESS') {
        flags[sid] = (flags[sid] || []).concat([api + ':' + st]);
        continue;
      }
      try {
        var norm = JSON.parse(ev[j][12] || '{}');
        if (api === 'HPD' && norm.violations_open !== undefined) map[sid].hpd_violations = norm.violations_open;
        if (api === 'PLUTO' && norm.landuse) map[sid].pluto_landuse = norm.landuse;
        if (api === 'LL84' && norm.site_eui !== undefined) map[sid].ll84_eui = norm.site_eui;
        if (api === 'DOB' && norm.job_count_open !== undefined) map[sid].dob_jobs_open = norm.job_count_open;
      } catch (e) {}
    }
    Object.keys(flags).forEach(function (k) {
      map[k].enrichment_flags = flags[k].join(';');
    });
    var sh = C.sheet(C.SHEETS.CURRENT);
    sh.clear();
    var headers = ['property_id','bbl','bin','address','borough','owner_source','hpd_violations','pluto_landuse','ll84_eui','dob_jobs_open','enrichment_flags','last_enrichment_ts'];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    var rows = Object.keys(map).map(function (k) {
      var m = map[k];
      return headers.map(function (h) { return m[h]; });
    });
    if (rows.length) sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }

  function syncCrmFromHistory_() {
    var C = DEMO.Config;
    var hist = C.sheet(C.SHEETS.HISTORY).getDataRange().getValues();
    var latest = {};
    for (var i = 1; i < hist.length; i++) {
      if (!hist[i][1]) continue;
      latest[hist[i][1]] = { status: hist[i][3], ts: hist[i][4] };
    }
    var pipe = C.sheet(C.SHEETS.CRM);
    var values = pipe.getDataRange().getValues();
    for (var r = 1; r < values.length; r++) {
      var pid = values[r][0];
      if (latest[pid]) {
        pipe.getRange(r + 1, 5).setValue(latest[pid].status);
        pipe.getRange(r + 1, 6).setValue(latest[pid].ts);
      }
    }
  }

  function refreshActive_() {
    var C = DEMO.Config;
    var pipe = C.sheet(C.SHEETS.CRM).getDataRange().getValues();
    var cur = C.sheet(C.SHEETS.CURRENT).getDataRange().getValues();
    var byId = {};
    for (var i = 1; i < cur.length; i++) byId[cur[i][0]] = cur[i];
    var rows = [];
    for (var j = 1; j < pipe.length; j++) {
      var st = pipe[j][4];
      if (st === 'Qualified' || st === 'Outreach' || st === 'Meeting') {
        var c = byId[pipe[j][0]] || [];
        rows.push([pipe[j][0], pipe[j][1], pipe[j][2], pipe[j][3], st, c[6] || '', pipe[j][5]]);
      }
    }
    var sh = C.sheet(C.SHEETS.ACTIVE);
    sh.clear();
    sh.getRange(1, 1, 1, 7).setValues([['property_id','bbl','bin','address','status','hpd_violations','updated_at']]);
    if (rows.length) sh.getRange(2, 1, rows.length, 7).setValues(rows);
  }

  return { refreshAll: refreshAll };
})();
