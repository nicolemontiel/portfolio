# Planted ("seeded") defects: disclosure

This is an independent portfolio project. The app is a small demo I use as a system under test. To show defect detection honestly, five defects were planted in it **on purpose**. They switch on with `SEEDED_DEFECTS=1`, the default.

| ID | Planted defect | Where in the code |
|---|---|---|
| D1 | Cancel does not reopen the slot | `app/server.js`, cancel handler |
| D2 | Reason limit off by one (201 accepted) | `app/server.js`, booking handler |
| D3 | Duplicate-email check is case-sensitive | `app/server.js`, patient handler |
| D4 | "Reason for visit" label removed | `app/server.js`, `page()` |
| D5 | Unreadable date crashes slot search (500) | `app/server.js`, slots handler |

`SEEDED_DEFECTS=0` runs the corrected build. The same test suite runs against both builds:
- **Release candidate (seeded):** the defect-targeting tests should fail, and they did (12 failures covering all 5 defects).
- **After fixes:** every test should pass, and they did (74 of 74). This is the regression check.

**What was not planted:** F-01, the WebKit date-refresh issue, came up while building the suite. It is fixed in both builds and logged in [defect-reports.md](defect-reports.md#f-01-not-planted).

**Why plant defects at all?** A real production app wouldn't let me show API, database and UI testing together, and I can't use any employer or client system. Planting known defects also lets a reviewer check that the suite catches what it claims to catch.
