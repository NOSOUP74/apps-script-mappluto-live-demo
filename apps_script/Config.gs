var DEMO = DEMO || {};
DEMO.Config = (function () {
  var SHEETS = {
    START: 'START HERE',
    RAW: 'RAW SOURCE',
    CURRENT: 'CURRENT PROPERTIES',
    EVENTS: 'ENRICHMENT EVENTS',
    CRM: 'CRM PIPELINE',
    HISTORY: 'STATUS HISTORY',
    ACTIVE: 'ACTIVE LIST',
    RUN: 'RUN CONTROL',
    CONFIG: 'CONFIG',
    LIVE_ENRICHMENT: 'LIVE ENRICHMENT',
    LIVE_EVENTS: 'LIVE API EVENTS'
  };

  var APIS = ['HPD', 'PLUTO', 'LL84', 'DOB'];
  var STAGES = ['Raw', 'Qualified', 'Outreach', 'Meeting'];

  var PROPS = {
    CHECKPOINT: 'crm_demo_checkpoint',
    RUN_STATE: 'crm_demo_run_state',
    MODE: 'crm_demo_mode' // fixture | live_smoke
  };

  function getSs_() {
    return SpreadsheetApp.getActive();
  }

  function sheet(name) {
    var ss = getSs_();
    var sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    return sh;
  }

  function mode() {
    var p = PropertiesService.getScriptProperties().getProperty(PROPS.MODE);
    return p || 'fixture';
  }

  return {
    SHEETS: SHEETS,
    APIS: APIS,
    STAGES: STAGES,
    PROPS: PROPS,
    sheet: sheet,
    mode: mode,
    batchSize: 4,
    maxAttempts: 3,
    /** Official NYC Open Data example (optional smoke only). No secrets. */
    liveEndpoint: 'https://data.cityofnewyork.us/resource/64uk-42ks.json'
  };
})();
