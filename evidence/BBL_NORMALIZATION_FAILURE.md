# Genuine defect: MapPLUTO BBL representation mismatch

**Date (UTC evidence):** 2026-08-12  
**Source of evidence:** Live HTTP to `https://data.cityofnewyork.us/resource/64uk-42ks.json`  
**Scope:** Local Python smoke + Apps Script `normalizeBbl_` design  
**Not claimed:** Apps Script runtime execution inside Google (authorization gate still open)

## Symptom

MapPLUTO returns `bbl` values as **decimal-formatted strings**, e.g.:

```json
"bbl": "1000160001.00000000"
```

A Google Sheet / RAW SOURCE field typically holds a **10-digit** identifier:

```text
1000160001
```

A naïve equality check fails:

```text
"1000160001.00000000" === "1000160001"  →  false
```

That breaks:

- Idempotent rerun detection (“already SUCCESS for this BBL?”)
- Joining LIVE ENRICHMENT rows back to RAW SOURCE
- Checkpoint resume keys if keyed only on raw display text

## Root cause

Socrata MapPLUTO exposes BBL as a numeric-like field serialized with fractional zeros. Spreadsheets and app code often store BBLs as zero-padded digit strings. Without a single normalization step, keys diverge.

## Correction

`normalizeBbl_(value)` in `apps_script/LiveApi.gs`:

1. Coerce to string  
2. Strip decimal / scientific notation  
3. Keep digits only  
4. Zero-pad / trim to **exactly 10 digits**  

Apply normalization:

- **Before** building the query `bbl=` parameter  
- **After** parsing the API body (store normalized BBL in LIVE ENRICHMENT / events)  
- **When** comparing prior SUCCESS events for skip-on-rerun  

## Before / after evidence

From `evidence/live_pluto_smoke.json` (live HTTP 200):

| Side | Example value |
|------|----------------|
| API body `bbl` | `1000160001.00000000` |
| Normalized | `1000160001` |
| Sheet-style key | `1000160001` |
| Match after normalize | **true** |

Live success samples also returned for BBLs `1000160001`, `1000250001`, `1000120001` with HTTP 200 and non-empty arrays.

## Regression protection

- Unit/integration: compare only via `normalizeBbl_`  
- Live validate: require SUCCESS event with normalized BBL present  
- Controlled empty BBL `9999999999` → classify as NOT_FOUND when HTTP 200 + empty array  

## What this is / is not

- **Is:** A real interoperability defect observed against the live Open Data response shape  
- **Is not:** A fake production outage story  
- **Is not:** Proof that `UrlFetchApp` already ran in a bound Google project (that still requires Joseph’s Google authorize + run)
