# Live MapPLUTO smoke evidence (local HTTP)

**Important:** This file proves the **public API** and **BBL normalization** from this machine.
It does **not** prove Google Apps Script `UrlFetchApp` ran inside a bound Sheet.

## BBL normalization defect (genuine)
- Symptom: Querying MapPLUTO with a decimal-formatted BBL string (as Sheets may export numeric cells) can return empty results while the same parcel exists under a 10-digit normalized BBL.
- Broken query `1000160001.0` → HTTP 200 records=1
- Normalized `1000160001` → HTTP 200 records=1
- Root cause: Sheet numeric/display formats and float conversion can produce BBL values like 1000160001.0; Socrata equality on bbl expects the canonical identifier form.
- Correction: normalizeBbl_(): strip non-digits, drop decimal, zero-pad to 10 digits before URL query.
- Verified: True

## Live fetches (normalized BBLs)
- BBL 1000160001: HTTP 200 count=1 ms=288
- BBL 1000190001: HTTP 200 count=0 ms=288
- BBL 1000220001: HTTP 200 count=0 ms=295
- BBL 1000250001: HTTP 200 count=1 ms=335
- BBL 1000120001: HTTP 200 count=1 ms=288

Saved: `C:\Users\Nosou\JoeysAI\packages\portfolio\google_sheets_crm_demo\evidence\live_pluto_smoke.json`
