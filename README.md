# Google Sheets + Apps Script API enrichment demo (sanitized)

Independent demonstration project created to illustrate a Google Sheets and Apps Script API-enrichment workflow. It contains public and fictional demonstration data and is not previous paid client work.

## What this is

Portable **Google Apps Script** sources for:

- Immutable RAW SOURCE design (never overwrite imports)
- Fixture enrichment adapters (HPD/PLUTO/LL84/DOB patterns)
- **Live MapPLUTO** calls via `UrlFetchApp` (`LiveApi.gs`)
- Append-only LIVE API EVENTS
- Retry/backoff for 429/5xx, checkpoints, LockService
- BBL normalization (critical for MapPLUTO `bbl` decimals)

## Live API

Official NYC Open Data MapPLUTO:

`https://data.cityofnewyork.us/resource/64uk-42ks.json`

Selected fields only: bbl, address, borough, zipcode, yearbuilt, numfloors, bldgarea, landuse  
**No owner names. No API keys.**

## How to run (your Google account)

1. Create a **private** Google Sheet.
2. Extensions → Apps Script → paste files from `apps_script/`.
3. Save. Authorize when prompted (spreadsheets + external request).
4. Run **CRM Tools → Initialize Demo**.
5. Run **CRM Tools → Run LIVE MapPLUTO Test (UrlFetchApp)**.
6. Run it a second time — prior SUCCESS BBLs should skip.
7. Confirm **RAW SOURCE** unchanged; results in **LIVE ENRICHMENT** / **LIVE API EVENTS**.

## Evidence in this package

- `evidence/live_pluto_smoke.*` — live HTTP from a non-GAS runner proving the Open Data endpoint and BBL shape.
- `evidence/BBL_NORMALIZATION_FAILURE.md` — genuine mismatch: API returns `1000160001.00000000` vs sheet `1000160001`.

## Honesty

Until you complete steps 1–7 on Google, this repo alone does **not** prove a bound Apps Script project already executed in your account. It **does** prove the source contains `UrlFetchApp`, correct scopes, and the live API contract.

## License / reuse

Demo code for proposal education. Not a client deliverable. No warranty.
