var DEMO = DEMO || {};
DEMO.Fixtures = (function () {
  /** Deterministic seed — mirrors fixtures/records.json (fictional). */
  function seedRecords() {
    return [
      {bbl:'1000120001',bin:'1000001',address:'12 Fiction Ave',borough:'Manhattan',owner:'Harbor Solar LLC (fictional)',year_built:1920,stories:6,units:24},
      {bbl:'1000450022',bin:'1000045',address:'88 Demo Street',borough:'Manhattan',owner:'Cedar Ridge Properties (fictional)',year_built:1955,stories:12,units:96},
      {bbl:'3011200033',bin:'3001120',address:'210 Mock Blvd',borough:'Brooklyn',owner:'Blue Haven Holdings (fictional)',year_built:1938,stories:4,units:16},
      {bbl:'2025000044',bin:'2002500',address:'55 Sample Court',borough:'Bronx',owner:'Northline Realty (fictional)',year_built:1962,stories:8,units:64},
      {bbl:'4018800055',bin:'4001880',address:'901 Trial Road',borough:'Queens',owner:'Pilot Energy Co (fictional)',year_built:1975,stories:3,units:12},
      {bbl:'5030100066',bin:'5003010',address:'17 Checkpoint Ln',borough:'Staten Island',owner:'Resume Builders LLC (fictional)',year_built:1988,stories:2,units:4},
      {bbl:'1000990077',bin:'1000099',address:'404 Notfound Place',borough:'Manhattan',owner:'Missing Parcel Trust (fictional)',year_built:1910,stories:5,units:20},
      {bbl:'1002000088',bin:'1000200',address:'429 Rate Limit Way',borough:'Manhattan',owner:'Throttle Capital (fictional)',year_built:2001,stories:20,units:180},
      {bbl:'3013000099',bin:'3001300',address:'500 Server Error Ave',borough:'Brooklyn',owner:'Retry Partners (fictional)',year_built:1948,stories:7,units:42},
      {bbl:'2027000100',bin:'2002700',address:'77 Malformed Loop',borough:'Bronx',owner:'Bad JSON Holdings (fictional)',year_built:1930,stories:6,units:30},
      {bbl:'1000120001',bin:'1999999',address:'12 Fiction Ave (conflict BIN)',borough:'Manhattan',owner:'Conflict Flag Co (fictional)',year_built:1920,stories:6,units:24},
      {bbl:'4019900111',bin:'4001990',address:'33 Partial Pass St',borough:'Queens',owner:'Batch Safe LLC (fictional)',year_built:1999,stories:10,units:80},
      {bbl:'5032200122',bin:'5003220',address:'140 Resume Point',borough:'Staten Island',owner:'Checkpoint Solar (fictional)',year_built:2010,stories:3,units:9},
      {bbl:'3015500133',bin:'3001550',address:'62 Stable Id Road',borough:'Brooklyn',owner:'Hash Preserve Inc (fictional)',year_built:1925,stories:5,units:22},
      {bbl:'2028800144',bin:'2002880',address:'8 Append Only Way',borough:'Bronx',owner:'History Keepers (fictional)',year_built:1950,stories:9,units:54},
      {bbl:'1003300155',bin:'1000330',address:'19 Active List Dr',borough:'Manhattan',owner:'Pipeline Demo LLC (fictional)',year_built:2005,stories:15,units:120}
    ];
  }

  /**
   * Simulated municipal adapters (HPD, PLUTO, LL84, DOB).
   * attemptCount is per source_row_id+api (script properties or sheet history).
   */
  function callApi(api, row, attemptCount) {
    var bbl = String(row.bbl);
    var bin = String(row.bin);
    if (bin === '1999999') {
      return { status: 409, result_status: 'CONFLICT', error: 'Conflicting BIN for BBL — flagged', body: { conflict: true } };
    }
    if (bbl === '1000990077' && api === 'HPD') {
      return { status: 404, result_status: 'NOT_FOUND', error: '404 not found (fixture)', body: null };
    }
    if (bbl === '1002000088' && api === 'HPD') {
      if (attemptCount <= 1) {
        return { status: 429, result_status: 'RETRYABLE', error: '429 rate limited', retry_after: 1, body: null };
      }
      return { status: 200, result_status: 'SUCCESS', error: '', body: { violations_open: 0, after_retry: true } };
    }
    if (bbl === '3013000099' && api === 'HPD') {
      if (attemptCount <= 1) {
        return { status: 500, result_status: 'RETRYABLE', error: '500 server error', body: null };
      }
      return { status: 200, result_status: 'SUCCESS', error: '', body: { violations_open: 3, after_retry: true } };
    }
    if (bbl === '2027000100' && api === 'HPD') {
      return { status: 200, result_status: 'MALFORMED', error: 'Malformed payload permanent', body: null };
    }
    var bodies = {
      HPD: { violations_open: 1, class_b: 1 },
      PLUTO: { landuse: '04', zonedist1: 'R6', bldgarea: 12000 },
      LL84: { site_eui: 70, energy_star_score: 55 },
      DOB: { job_count_open: 0, permit_status: 'NONE' }
    };
    return { status: 200, result_status: 'SUCCESS', error: '', body: bodies[api] || {} };
  }

  return { seedRecords: seedRecords, callApi: callApi };
})();
