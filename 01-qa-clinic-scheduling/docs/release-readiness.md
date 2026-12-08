# Release readiness assessment

**Release:** Maple Ridge online scheduling, release candidate (seeded build)
**Date of runs:** 2026-12-08 · **Source of numbers:** `results/summary.json` (generated from Playwright output)

## Recommendation: No-go for the release candidate

| Exit criterion | Release candidate | After fixes |
|---|---|---|
| No open Critical or High defects | Not met: D1, D3 open | Met |
| Automated pass rate ≥ 98% | Not met: 83.8% (62 of 74) | Met: 100% (74 of 74) |
| Every requirement has executed tests | Met: 9 of 9 | Met: 9 of 9 |
| No automated accessibility violations | Not met: D4 | Met |
| Manual checks (exploratory, NVDA, UAT) | Pending | Pending |

## Why no-go, in plain words
1. **D1 (High):** every online cancellation permanently removes a time from the schedule. Within weeks, a busy clinic would show fewer openings than it has.
2. **D3 (High):** the same patient can end up with two records. In healthcare that splits a person's history, and it needs a cleanup once found.
3. **D4 (Medium):** screen-reader users can't tell what the reason field is for. This is an accessibility compliance risk.

D2 and D5 alone would not block release (Low and Medium, with workarounds), but they are fixed in the same build.

## After fixes
The regression run passed 74 of 74 tests across the API, database and four browser projects. My recommendation moves to **ready for UAT, not production**. Production release waits on:
- a 60-minute exploratory session ([charter](exploratory-charter.md)),
- a manual NVDA screen-reader pass,
- UAT scenarios U1–U6 ([plan](uat-plan.md)) signed off by the clinic operations lead,
- after release: a SQL duplicate-patient check on existing data (query in D3's report), because D3 may already have created duplicates.

## Risks accepted if released after UAT
- Real email/SMS delivery is not tested (only scheduling of the records).
- No load testing: behavior at morning peak booking times is unknown.
