var DEMO = DEMO || {};
DEMO.Init = (function () {
  var C = null;

  function init() {
    C = DEMO.Config;
    ensureTabs_();
    seedRaw_();
    seedCrmRaw_();
    writeStartHere_();
    writeConfigTab_();
    DEMO.Views.refreshAll();
    protectRaw_();
  }

  function ensureTabs_() {
    Object.keys(C.SHEETS).forEach(function (k) {
      C.sheet(C.SHEETS[k]);
    });
  }

  /** 16 fictional NYC-style rows — never overwrite after import. */
  function seedRaw_() {
    var sh = C.sheet(C.SHEETS.RAW);
    sh.clear();
    var headers = [
      'source_row_id', 'import_ts', 'bbl', 'bin', 'address', 'borough', 'owner',
      'year_built', 'stories', 'units', 'source_hash'
    ];
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    var seed = DEMO.Fixtures.seedRecords();
    var rows = [];
    var now = new Date().toISOString();
    for (var i = 0; i < seed.length; i++) {
      var r = seed[i];
      var sid = 'SRC_' + r.bbl + '_' + r.bin + '_' + ('00' + (i + 1)).slice(-3);
      var base = {
        source_row_id: sid,
        bbl: r.bbl,
        bin: r.bin,
        address: r.address,
        borough: r.borough,
        owner: r.owner,
        year_built: r.year_built,
        stories: r.stories,
        units: r.units
      };
      var hash = DEMO.Util.stableHash(base);
      rows.push([
        sid, now, r.bbl, r.bin, r.address, r.borough, r.owner,
        r.year_built, r.stories, r.units, hash
      ]);
    }
    sh.getRange(2, 1, rows.length, headers.length).setValues(rows);
  }

  function seedCrmRaw_() {
    var raw = C.sheet(C.SHEETS.RAW).getDataRange().getValues();
    var hist = C.sheet(C.SHEETS.HISTORY);
    hist.clear();
    hist.getRange(1, 1, 1, 7).setValues([[
      'event_id', 'property_id', 'old_status', 'new_status', 'timestamp', 'user', 'note'
    ]]);
    var pipe = C.sheet(C.SHEETS.CRM);
    pipe.clear();
    pipe.getRange(1, 1, 1, 6).setValues([[
      'property_id', 'bbl', 'bin', 'address', 'current_status', 'updated_at'
    ]]);
    var now = new Date().toISOString();
    var hrows = [];
    var prows = [];
    for (var i = 1; i < raw.length; i++) {
      var sid = raw[i][0];
      hrows.push(['ST_init_' + i, sid, '', 'Raw', now, 'system', 'Import seed']);
      prows.push([sid, raw[i][2], raw[i][3], raw[i][4], 'Raw', now]);
    }
    if (hrows.length) hist.getRange(2, 1, hrows.length, 7).setValues(hrows);
    if (prows.length) pipe.getRange(2, 1, prows.length, 6).setValues(prows);

    var ev = C.sheet(C.SHEETS.EVENTS);
    ev.clear();
    ev.getRange(1, 1, 1, 13).setValues([[
      'run_id', 'source_row_id', 'bbl', 'bin', 'api_source', 'attempt_number',
      'request_ts', 'completion_ts', 'result_status', 'http_status',
      'error_description', 'payload_hash', 'normalized_json'
    ]]);
  }

  function writeStartHere_() {
    var sh = C.sheet(C.SHEETS.START);
    sh.clear();
    var lines = [
      ['Google Sheets data enrichment + lightweight CRM (Apps Script)'],
      ['Fictional proposal demonstration — not previous paid client work.'],
      [''],
      ['Tabs: RAW SOURCE (immutable) | ENRICHMENT EVENTS (append-only)'],
      ['CURRENT PROPERTIES / ACTIVE LIST are derived views — not source of truth.'],
      ['CRM stages: Raw → Qualified → Outreach → Meeting'],
      ['Menu: CRM Tools → Initialize / Run / Resume / Validate / Move stage'],
      [''],
      ['No API keys, passwords, or personal contact details are stored in this demo.']
    ];
    sh.getRange(1, 1, lines.length, 1).setValues(lines);
  }

  function writeConfigTab_() {
    var sh = C.sheet(C.SHEETS.CONFIG);
    sh.clear();
    sh.getRange(1, 1, 8, 2).setValues([
      ['key', 'value'],
      ['mode', 'fixture'],
      ['batch_size', String(C.batchSize)],
      ['max_attempts', String(C.maxAttempts)],
      ['apis', C.APIS.join(',')],
      ['crm_stages', C.STAGES.join(' > ')],
      ['live_endpoint', C.liveEndpoint],
      ['live_tested', 'false']
    ]);
  }

  function protectRaw_() {
    var sh = C.sheet(C.SHEETS.RAW);
    var protections = sh.getProtections(SpreadsheetApp.ProtectionType.SHEET);
    protections.forEach(function (p) { p.remove(); });
    var p = sh.protect().setDescription('RAW SOURCE immutable');
    p.setWarningOnly(true);
  }

  return { initializeDemo: init };
})();
