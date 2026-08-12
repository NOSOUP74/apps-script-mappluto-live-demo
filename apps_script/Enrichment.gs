var DEMO = DEMO || {};
DEMO.Enrichment = (function () {
  function runPass(opts) {
    opts = opts || {};
    var C = DEMO.Config;
    var resume = !!opts.resume;
    var runId = opts.run_id || ('RUN_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12));
    var raw = readRaw_();
    var events = readEvents_();
    var work = buildWork_(raw, events);
    var cp = DEMO.Util.getCheckpoint();
    var idx = 0;
    if (resume && cp && cp.next_index != null) {
      idx = Number(cp.next_index) || 0;
      if (cp.run_id) runId = cp.run_id;
    }
    var written = 0;
    var skipped = 0;
    var batch = 0;

    while (idx < work.length) {
      var item = work[idx];
      if (hasSuccess_(events, item.sid, item.api) || isPermanent_(events, item.sid, item.api)) {
        skipped++;
        idx++;
        continue;
      }
      var attempt = countAttempts_(events, item.sid, item.api) + 1;
      if (attempt > 1) {
        DEMO.Util.sleepBackoff_(attempt, 0);
      }
      var row = item.row;
      var resp = DEMO.Fixtures.callApi(item.api, row, attempt);
      if ((resp.status === 429 || resp.status >= 500) && resp.retry_after) {
        DEMO.Util.sleepBackoff_(attempt, resp.retry_after);
      }
      var norm = normalize_(resp.body);
      var payloadHash = DEMO.Util.stableHash(resp.body || { err: resp.error });
      var now = new Date().toISOString();
      appendEvent_({
        run_id: runId,
        source_row_id: item.sid,
        bbl: row.bbl,
        bin: row.bin,
        api_source: item.api,
        attempt_number: attempt,
        request_ts: now,
        completion_ts: now,
        result_status: resp.result_status,
        http_status: resp.status,
        error_description: resp.error || '',
        payload_hash: payloadHash,
        normalized_json: JSON.stringify(norm)
      });
      events.push({
        source_row_id: item.sid,
        api_source: item.api,
        result_status: resp.result_status
      });
      written++;
      idx++;
      batch++;
      DEMO.Util.setCheckpoint({
        run_id: runId,
        next_index: idx,
        work_total: work.length,
        saved_at: now,
        complete: idx >= work.length
      });
      // batch guard for Apps Script 6-min limit
      if (batch >= C.batchSize * 3) break;
    }

    writeRunControl_(runId, written, skipped, idx, work.length);
    DEMO.Views.refreshAll();
    return {
      run_id: runId,
      written: written,
      skipped: skipped,
      next_index: idx,
      work_total: work.length,
      complete: idx >= work.length
    };
  }

  function readRaw_() {
    var sh = DEMO.Config.sheet(DEMO.Config.SHEETS.RAW);
    var values = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < values.length; i++) {
      if (!values[i][0]) continue;
      out.push({
        source_row_id: values[i][0],
        bbl: values[i][2],
        bin: values[i][3],
        address: values[i][4]
      });
    }
    return out;
  }

  function readEvents_() {
    var sh = DEMO.Config.sheet(DEMO.Config.SHEETS.EVENTS);
    var values = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < values.length; i++) {
      if (!values[i][1]) continue;
      out.push({
        source_row_id: values[i][1],
        api_source: values[i][4],
        result_status: values[i][8]
      });
    }
    return out;
  }

  function buildWork_(raw, events) {
    var work = [];
    for (var i = 0; i < raw.length; i++) {
      for (var a = 0; a < DEMO.Config.APIS.length; a++) {
        var api = DEMO.Config.APIS[a];
        var sid = raw[i].source_row_id;
        if (!hasSuccess_(events, sid, api) && !isPermanent_(events, sid, api)) {
          work.push({ sid: sid, api: api, row: raw[i] });
        }
      }
    }
    return work;
  }

  function hasSuccess_(events, sid, api) {
    for (var i = 0; i < events.length; i++) {
      if (events[i].source_row_id === sid && events[i].api_source === api && events[i].result_status === 'SUCCESS') return true;
    }
    return false;
  }

  function isPermanent_(events, sid, api) {
    for (var i = events.length - 1; i >= 0; i--) {
      if (events[i].source_row_id === sid && events[i].api_source === api) {
        var s = events[i].result_status;
        return s === 'MALFORMED' || s === 'NOT_FOUND' || s === 'CONFLICT';
      }
    }
    return false;
  }

  function countAttempts_(events, sid, api) {
    var n = 0;
    for (var i = 0; i < events.length; i++) {
      if (events[i].source_row_id === sid && events[i].api_source === api) n++;
    }
    return n;
  }

  function normalize_(body) {
    if (!body || typeof body !== 'object') return {};
    var keep = ['violations_open', 'landuse', 'zonedist1', 'bldgarea', 'site_eui', 'energy_star_score', 'job_count_open', 'permit_status', 'conflict', 'after_retry'];
    var o = {};
    keep.forEach(function (k) { if (body[k] !== undefined) o[k] = body[k]; });
    return o;
  }

  function appendEvent_(e) {
    var sh = DEMO.Config.sheet(DEMO.Config.SHEETS.EVENTS);
    sh.appendRow([
      e.run_id, e.source_row_id, e.bbl, e.bin, e.api_source, e.attempt_number,
      e.request_ts, e.completion_ts, e.result_status, e.http_status,
      e.error_description, e.payload_hash, e.normalized_json
    ]);
  }

  function writeRunControl_(runId, written, skipped, idx, total) {
    var sh = DEMO.Config.sheet(DEMO.Config.SHEETS.RUN);
    sh.clear();
    sh.getRange(1, 1, 6, 2).setValues([
      ['key', 'value'],
      ['last_run_id', runId],
      ['last_status', idx >= total ? 'complete' : 'partial'],
      ['written', String(written)],
      ['skipped', String(skipped)],
      ['checkpoint', JSON.stringify(DEMO.Util.getCheckpoint())]
    ]);
  }

  return { runPass: runPass };
})();
