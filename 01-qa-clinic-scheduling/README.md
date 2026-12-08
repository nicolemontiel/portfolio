# QA case study: clinic appointment scheduling

**Independent portfolio project by Nicole Montiel.** Fictional clinic, synthetic data. Not a client or employer engagement.

![QA dashboard](docs/dashboard.png)

| The app under test: registration | Booking and My appointments |
|---|---|
| ![Registration screen](docs/app-register.png) | ![Booking screen](docs/app-booking.png) |

## In 60 seconds
| | |
|---|---|
| **Problem** | A clinic's online scheduler (registration, booking, cancellation, reminders) is a release candidate. Is it safe to ship? |
| **What I did** | Wrote 9 testable requirements and a test strategy. Built 56 automated test cases (74 runs across 4 browsers) at the API, database (SQL), UI and accessibility levels. Logged and triaged defects, then made a go/no-go call against written exit criteria. |
| **Tools** | Playwright (TypeScript), REST API testing, SQL (SQLite), axe-core (automated WCAG 2.1 A/AA checks, not a full compliance audit), GitHub Actions |
| **Found** | All 5 planted defects caught (12 failing tests), including 2 High severity: cancelled times lost from the schedule, and duplicate patient records. Plus 1 real bug in Playwright's WebKit engine (Safari's engine, tested on Windows), not planted, found while building the suite. |
| **Recommendation** | **No-go** for the release candidate. After fixes: 74 of 74 automated tests pass → **ready for UAT, not production** until the exploratory session, screen-reader pass and UAT are done. |

> **Disclosure:** the five defects D1–D5 were planted on purpose so the suite's detection can be checked. See [docs/seeded-defects.md](docs/seeded-defects.md). Every number on the dashboard is generated from Playwright's results files. None is typed in by hand.

## Where to look (in order)
0. [One-page executive summary](EXECUTIVE-SUMMARY.md) (for non-technical readers)
1. [Dashboard](dashboard/index.html): results, defects, coverage, release decision
2. [Defect reports](docs/defect-reports.md): steps, expected vs actual (real output), severity and priority reasoning
3. [Test strategy and plan](docs/test-strategy-and-plan.md): scope, levels, techniques, exit criteria
4. [Test case inventory](docs/test-cases.md): all 56 cases with results for both builds
5. Code: [API tests](tests/api) · [SQL data checks](tests/db/data-integrity.spec.ts) · [UI page object](tests/ui/pages.ts) · [accessibility](tests/ui/accessibility.spec.ts)
6. [Release readiness](docs/release-readiness.md) · [Traceability matrix](docs/traceability.md) · [UAT plan](docs/uat-plan.md) · [Exploratory charter](docs/exploratory-charter.md)
7. [Quality audit](docs/quality-audit.md) · [2-minute demo script](DEMO-SCRIPT.md) · [Interview questions](INTERVIEW-QUESTIONS.md)

## Run it (Windows)
Needs [Node.js 24+](https://nodejs.org). In PowerShell, from this folder:
```powershell
npm install
npx playwright install chromium firefox webkit
npm run test:all        # runs both builds and rebuilds the dashboard (about 3 minutes)
start dashboard\index.html
```
Other commands:
```powershell
npm start                          # try the app yourself: http://localhost:3000 (seeded build)
$env:SEEDED_DEFECTS="0"; npm start # corrected build
npx playwright test --project=api  # API + SQL tests only (seeded build)
npm run report                     # Playwright's HTML report with traces and screenshots
```

## Test design at a glance
| Layer | Cases | Examples |
|---|---|---|
| API | 41 | required fields, email format, duplicate email, phone 9/10/11 digits, reason 0/1/199/200/201 chars, 23.9 vs 24.1-hour cancel |
| Database (SQL) | 6 | appointment row matches API; slot closed then reopened; reminder exactly 24h before; no duplicate emails; no orphans |
| UI (Chromium, Firefox, WebKit, mobile) | 6 | register → book → see it → cancel; error messages; freed time reappears |
| Accessibility | 3 | automated axe-core WCAG 2.1 A/AA scans on both screens; keyboard-only registration. A manual screen-reader pass is planned, not done |

## Limits (honest)
- The app is a small demo I built as the system under test. It is not a production system.
- No login, payments or real email/SMS. Notifications are checked as scheduled database records.
- WebKit was tested with Playwright's build on Windows, not on a real Mac or iPhone.
- Automated accessibility checks catch only part of real issues; the manual NVDA pass hasn't been done yet.
- CI: GitHub Actions runs both builds on every push (`.github/workflows/qa-tests.yml` at the repo root). First run 2026-12-08 matched the local results exactly.

## Skills shown
Test planning · requirements analysis · boundary-value and negative testing · API testing · SQL data validation · cross-browser automation (Playwright, TypeScript, page objects) · accessibility testing · defect reporting with severity/priority triage · release-readiness decisions · CI setup

## How this was built
Built with AI assistance (Claude Code). See [CONTRIBUTIONS.md](CONTRIBUTIONS.md) for exactly what I did and what the AI did.
