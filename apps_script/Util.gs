var DEMO = DEMO || {};
DEMO.Util = (function () {
  function stableHash(obj) {
    var s = JSON.stringify(obj);
    // Simple deterministic hash for Apps Script (not crypto; demo-grade)
    var h = 0;
    for (var i = 0; i < s.length; i++) {
      h = ((h << 5) - h) + s.charCodeAt(i);
      h |= 0;
    }
    var hex = (h >>> 0).toString(16);
    while (hex.length < 8) hex = '0' + hex;
    return 'h' + hex + '_' + s.length;
  }

  function props() {
    return PropertiesService.getScriptProperties();
  }

  function getCheckpoint() {
    var raw = props().getProperty(DEMO.Config.PROPS.CHECKPOINT);
    if (!raw) return {};
    try { return JSON.parse(raw); } catch (e) { return {}; }
  }

  function setCheckpoint(obj) {
    props().setProperty(DEMO.Config.PROPS.CHECKPOINT, JSON.stringify(obj || {}));
  }

  function sleepBackoff_(attempt, retryAfterSec) {
    if (retryAfterSec && retryAfterSec > 0) {
      Utilities.sleep(Math.min(retryAfterSec, 30) * 1000);
      return;
    }
    var ms = Math.min(8000, 250 * Math.pow(2, Math.max(0, attempt - 1)));
    Utilities.sleep(ms);
  }

  return {
    stableHash: stableHash,
    getCheckpoint: getCheckpoint,
    setCheckpoint: setCheckpoint,
    sleepBackoff_: sleepBackoff_
  };
})();
