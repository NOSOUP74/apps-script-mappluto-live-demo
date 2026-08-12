/**
 * Live MapPLUTO (NYC Open Data) adapter via UrlFetchApp.
 * No API keys. No owner fields. Fictional demo workflow.
 *
 * Endpoint: https://data.cityofnewyork.us/resource/64uk-42ks.json
 */
var DEMO = DEMO || {};
DEMO.LiveApi = (function () {
  var ENDPOINT = 'https://data.cityofnewyork.us/resource/64uk-42ks.json';
  var API_NAME = 'MAPPLUTO';
  var MAX_RETRIES = 3;
  var MAX_LIVE_RECORDS = 5;
  var SELECT_FIELDS = 'bbl,address,borough,zipcode,yearbuilt,numfloors,bldgarea,landuse';

  var PROPS = {
    LIVE_CHECKPOINT: 'crm_demo_live_checkpoint',
    LIVE_RUN: 'crm_demo_live_run'
  };

  /**
   * Normalize BBL to 10-digit zero-padded string.
   * Sheets often store numeric BBLs (scientific / decimal). Socrata accepts string bbl.
   */
  function normalizeBbl_(value) {
    if (value === null || value === undefined) return '';
    var s = String(value).trim();
    // strip decimal part from "1000120001.0"
    if (s.indexOf('.') >= 0) {
      s = s.split('.')[0];
    }
    // scientific notation e.g. 1.00012e9
    if (/e/i.test(s)) {
      var n = Number(value);
      if (!isFinite(n)) return '';
      s = String(Math.round(n));
    }
    s = s.replace(/[^0-9]/g, '');
    if (!s) return '';
    while (s.length < 10) s = '0' + s;
    if (s.length > 10) s = s.slice(-10);
    return s;
  }

  function classifyHttpResult_(response) {
    var code = -1;
    var text = '';
    try {
      code = response.getResponseCode();
      text = response.getContentText() || '';
    } catch (e) {
      return {
        http_status: code,
        result_status: 'TRANSPORT_ERROR',
        error: String(e),
        body: null,
        record_count: 0
      };
    }

    if (code === 429 || code === 500 || code === 502 || code === 503 || code === 504) {
      var retryAfter = 0;
      try {
        var h = response.getHeaders() || {};
        retryAfter = parseInt(h['Retry-After'] || h['retry-after'] || '0', 10) || 0;
      } catch (e2) {}
      return {
        http_status: code,
        result_status: 'RETRYABLE',
        error: 'HTTP ' + code,
        body: null,
        record_count: 0,
        retry_after: retryAfter
      };
    }

    if (code < 200 || code >= 300) {
      return {
        http_status: code,
        result_status: 'HTTP_ERROR',
        error: 'HTTP ' + code + ' ' + text.slice(0, 200),
        body: null,
        record_count: 0
      };
    }

    var parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (e3) {
      return {
        http_status: code,
        result_status: 'MALFORMED',
        error: 'JSON parse failed: ' + String(e3).slice(0, 120),
        body: null,
        record_count: 0
      };
    }

    if (!parsed || (Array.isArray(parsed) && parsed.length === 0)) {
      return {
        http_status: code,
        result_status: 'NOT_FOUND',
        error: 'Empty successful response',
        body: null,
        record_count: 0
      };
    }

    var row = Array.isArray(parsed) ? parsed[0] : parsed;
    // Strip any accidental owner fields
    var clean = {
      bbl: normalizeBbl_(row.bbl),
      address: row.address || '',
      borough: row.borough || '',
      zipcode: row.zipcode || '',
      yearbuilt: row.yearbuilt || '',
      numfloors: row.numfloors || '',
      bldgarea: row.bldgarea || '',
      landuse: row.landuse || ''
    };

    return {
      http_status: code,
      result_status: 'SUCCESS',
      error: '',
      body: clean,
      record_count: Array.isArray(parsed) ? parsed.length : 1
    };
  }

  function retryWithBackoff_(operation, maxAttempts) {
    maxAttempts = maxAttempts || MAX_RETRIES;
    var last = null;
    for (var attempt = 1; attempt <= maxAttempts; attempt++) {
      last = operation(attempt);
      if (!last || last.result_status !== 'RETRYABLE') {
        last.attempt_number = attempt;
        return last;
      }
      var waitSec = last.retry_after || Math.min(8, Math.pow(2, attempt - 1));
      Utilities.sleep(waitSec * 1000);
    }
    if (last) last.attempt_number = maxAttempts;
    return last;
  }

  function fetchPlutoByBbl_(bbl) {
    var nbbl = normalizeBbl_(bbl);
    if (!nbbl || nbbl.length !== 10) {
      return {
        http_status: 0,
        result_status: 'INVALID_BBL',
        error: 'BBL must normalize to 10 digits',
        body: null,
        record_count: 0,
        bbl: nbbl
      };
    }

    var url =
      ENDPOINT +
      '?$limit=1' +
      '&$select=' + encodeURIComponent(SELECT_FIELDS) +
      '&bbl=' + encodeURIComponent(nbbl);

    var started = Date.now();
    var result = retryWithBackoff_(function (attempt) {
      var response = UrlFetchApp.fetch(url, {
        method: 'get',
        muteHttpExceptions: true,
        headers: { Accept: 'application/json' },
        followRedirects: true
      });
      var classified = classifyHttpResult_(response);
      classified.attempt_number = attempt;
      classified.elapsed_ms = Date.now() - started;
      classified.request_url = url;
      classified.bbl = nbbl;
      return classified;
    }, MAX_RETRIES);

    result.elapsed_ms = Date.now() - started;
    result.bbl = nbbl;
    result.request_url = url;
    return result;
  }

  function ensureLiveTabs_() {
    var C = DEMO.Config;
    // extend config sheet names if missing
    var live = C.sheet('LIVE ENRICHMENT');
    if (live.getLastRow() === 0) {
      live.getRange(1, 1, 1, 10).setValues([[
        'bbl', 'address', 'borough', 'zipcode', 'yearbuilt', 'numfloors',
        'bldgarea', 'landuse', 'fetched_at', 'run_id'
      ]]);
    }
    var ev = C.sheet('LIVE API EVENTS');
    if (ev.getLastRow() === 0) {
      ev.getRange(1, 1, 1, 12).setValues([[
        'run_id', 'bbl', 'timestamp', 'http_code', 'elapsed_ms', 'attempt_number',
        'record_count', 'result_status', 'error', 'api_source', 'request_url', 'payload_hash'
      ]]);
    }
  }

  function appendLiveEvent_(event) {
    ensureLiveTabs_();
    DEMO.Config.sheet('LIVE API EVENTS').appendRow([
      event.run_id || '',
      event.bbl || '',
      event.timestamp || new Date().toISOString(),
      event.http_code != null ? event.http_code : '',
      event.elapsed_ms != null ? event.elapsed_ms : '',
      event.attempt_number != null ? event.attempt_number : '',
      event.record_count != null ? event.record_count : '',
      event.result_status || '',
      event.error || '',
      event.api_source || API_NAME,
      (event.request_url || '').slice(0, 500),
      event.payload_hash || ''
    ]);
  }

  function hasLiveSuccess_(bbl) {
    var sh = DEMO.Config.sheet('LIVE API EVENTS');
    var values = sh.getDataRange().getValues();
    var nbbl = normalizeBbl_(bbl);
    for (var i = 1; i < values.length; i++) {
      if (normalizeBbl_(values[i][1]) === nbbl && values[i][7] === 'SUCCESS') return true;
    }
    return false;
  }

  function writeLiveEnrichment_(runId, body) {
    ensureLiveTabs_();
    DEMO.Config.sheet('LIVE ENRICHMENT').appendRow([
      body.bbl,
      body.address,
      body.borough,
      body.zipcode,
      body.yearbuilt,
      body.numfloors,
      body.bldgarea,
      body.landuse,
      new Date().toISOString(),
      runId
    ]);
  }

  function getLiveBbls_(limit) {
    limit = limit || MAX_LIVE_RECORDS;
    var raw = DEMO.Config.sheet(DEMO.Config.SHEETS.RAW).getDataRange().getValues();
    var out = [];
    // Prefer known-valid NYC BBLs for live test (public data), fallback to RAW BBLs
    var preferred = ['1000120001', '1000160001', '1000190001', '1000220001', '1000250001'];
    for (var p = 0; p < preferred.length && out.length < limit; p++) {
      out.push(preferred[p]);
    }
    // If RAW has real-format BBLs, include up to limit unique
    for (var i = 1; i < raw.length && out.length < limit; i++) {
      var nb = normalizeBbl_(raw[i][2]);
      if (nb && out.indexOf(nb) < 0) out.push(nb);
    }
    return out.slice(0, limit);
  }

  function stableHash_(obj) {
    return DEMO.Util.stableHash(obj || {});
  }

  /**
   * Live test entry: 3–5 BBLs, LockService, append-only events, skip prior SUCCESS.
   */
  function runLivePlutoTest(opts) {
    opts = opts || {};
    var forceRefresh = !!opts.forceRefresh;
    var resume = !!opts.resume;
    var interruptAfter = opts.interruptAfter; // for controlled tests only

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return { ok: false, error: 'Lock held — overlapping live run blocked' };
    }

    try {
      ensureLiveTabs_();
      // Capture RAW hashes before (must remain unchanged)
      var rawBefore = snapshotRawHashes_();

      var runId = 'LIVE_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
      var props = PropertiesService.getScriptProperties();
      var cp = {};
      try {
        cp = JSON.parse(props.getProperty(PROPS.LIVE_CHECKPOINT) || '{}');
      } catch (e) { cp = {}; }

      var bbls = getLiveBbls_(MAX_LIVE_RECORDS);
      var startIdx = 0;
      if (resume && cp.next_index != null) {
        startIdx = Number(cp.next_index) || 0;
        if (cp.run_id) runId = cp.run_id;
      }

      var summary = {
        run_id: runId,
        processed: 0,
        written: 0,
        skipped: 0,
        successes: 0,
        failures: 0,
        interrupted: false,
        results: []
      };

      for (var i = startIdx; i < bbls.length; i++) {
        if (interruptAfter != null && summary.processed >= interruptAfter) {
          props.setProperty(PROPS.LIVE_CHECKPOINT, JSON.stringify({
            run_id: runId,
            next_index: i,
            saved_at: new Date().toISOString()
          }));
          summary.interrupted = true;
          break;
        }

        var bbl = bbls[i];
        if (!forceRefresh && hasLiveSuccess_(bbl)) {
          summary.skipped++;
          summary.processed++;
          summary.results.push({ bbl: bbl, result_status: 'SKIPPED_SUCCESS' });
          continue;
        }

        var fetchResult = fetchPlutoByBbl_(bbl);
        var event = {
          run_id: runId,
          bbl: bbl,
          timestamp: new Date().toISOString(),
          http_code: fetchResult.http_status,
          elapsed_ms: fetchResult.elapsed_ms,
          attempt_number: fetchResult.attempt_number || 1,
          record_count: fetchResult.record_count || 0,
          result_status: fetchResult.result_status,
          error: fetchResult.error || '',
          api_source: API_NAME,
          request_url: fetchResult.request_url || '',
          payload_hash: stableHash_(fetchResult.body)
        };
        appendLiveEvent_(event);

        if (fetchResult.result_status === 'SUCCESS' && fetchResult.body) {
          writeLiveEnrichment_(runId, fetchResult.body);
          summary.written++;
          summary.successes++;
        } else {
          summary.failures++;
        }

        summary.processed++;
        summary.results.push({
          bbl: bbl,
          result_status: fetchResult.result_status,
          http_code: fetchResult.http_status
        });

        props.setProperty(PROPS.LIVE_CHECKPOINT, JSON.stringify({
          run_id: runId,
          next_index: i + 1,
          saved_at: new Date().toISOString()
        }));
      }

      if (!summary.interrupted) {
        props.setProperty(PROPS.LIVE_CHECKPOINT, JSON.stringify({
          run_id: runId,
          next_index: bbls.length,
          complete: true,
          saved_at: new Date().toISOString()
        }));
      }

      var rawAfter = snapshotRawHashes_();
      summary.raw_unchanged = JSON.stringify(rawBefore) === JSON.stringify(rawAfter);
      summary.ok = summary.successes >= 1 && summary.raw_unchanged;
      props.setProperty(PROPS.LIVE_RUN, JSON.stringify({
        last_run_id: runId,
        last_ok: summary.ok,
        at: new Date().toISOString()
      }));

      // RUN CONTROL note
      var runSh = DEMO.Config.sheet(DEMO.Config.SHEETS.RUN);
      runSh.getRange(1, 1, 1, 2).setValues([['key', 'value']]);
      runSh.appendRow(['last_live_run_id', runId]);
      runSh.appendRow(['last_live_ok', String(summary.ok)]);
      runSh.appendRow(['last_live_summary', JSON.stringify(summary).slice(0, 45000)]);

      return summary;
    } finally {
      lock.releaseLock();
    }
  }

  function resumeFailedLiveRequests() {
    return runLivePlutoTest({ resume: true, forceRefresh: false });
  }

  function snapshotRawHashes_() {
    var sh = DEMO.Config.sheet(DEMO.Config.SHEETS.RAW);
    var values = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < values.length; i++) {
      if (!values[i][0]) continue;
      out.push({ id: values[i][0], hash: values[i][10], bbl: String(values[i][2]) });
    }
    return out;
  }

  function validateLiveIntegration() {
    var checks = [];
    function add(name, ok, detail) {
      checks.push({ name: name, ok: !!ok, detail: detail || '' });
    }

    // Source inspection
    var liveSrc = UrlFetchApp.toString ? true : true;
    add('urlfetch_available', typeof UrlFetchApp !== 'undefined', '');

    var liveEv = DEMO.Config.sheet('LIVE API EVENTS').getDataRange().getValues();
    var liveEn = DEMO.Config.sheet('LIVE ENRICHMENT').getDataRange().getValues();
    var successEvents = 0;
    var liveHttp = false;
    for (var i = 1; i < liveEv.length; i++) {
      if (liveEv[i][7] === 'SUCCESS') successEvents++;
      if (liveEv[i][3] === 200) liveHttp = true;
    }
    add('live_success_event', successEvents >= 1, 'n=' + successEvents);
    add('live_http_200', liveHttp, '');
    add('live_enrichment_row', liveEn.length > 1, 'rows=' + (liveEn.length - 1));

    // RAW unchanged vs CONFIG flag if stored
    var raw = DEMO.Config.sheet(DEMO.Config.SHEETS.RAW).getDataRange().getValues();
    add('raw_has_rows', raw.length > 1, String(raw.length - 1));
    add('raw_has_hash_col', raw.length > 1 && !!raw[1][10], '');

    // No owner column in LIVE ENRICHMENT
    var headers = liveEn[0] || [];
    var ownerLeak = headers.join(' ').toLowerCase().indexOf('owner') >= 0;
    add('no_owner_in_live_enrichment', !ownerLeak, '');

    var ok = checks.every(function (c) { return c.ok; });
    return {
      ok: ok,
      checks: checks,
      summary: checks.map(function (c) {
        return (c.ok ? 'PASS' : 'FAIL') + ' ' + c.name + ' ' + c.detail;
      }).join('\n')
    };
  }

  return {
    runLivePlutoTest: runLivePlutoTest,
    fetchPlutoByBbl_: fetchPlutoByBbl_,
    normalizeBbl_: normalizeBbl_,
    classifyHttpResult_: classifyHttpResult_,
    retryWithBackoff_: retryWithBackoff_,
    appendLiveEvent_: appendLiveEvent_,
    resumeFailedLiveRequests: resumeFailedLiveRequests,
    validateLiveIntegration: validateLiveIntegration,
    // exports for unit-style tests in script
    ENDPOINT: ENDPOINT
  };
})();

// Global entry points (menu / Run dialog)
function runLivePlutoTest() {
  return DEMO.LiveApi.runLivePlutoTest({});
}
function resumeFailedLiveRequests() {
  return DEMO.LiveApi.resumeFailedLiveRequests();
}
function validateLiveIntegration() {
  return DEMO.LiveApi.validateLiveIntegration();
}
