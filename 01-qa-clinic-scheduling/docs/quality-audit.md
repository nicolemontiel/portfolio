# Quality audit: Project 01 against the original requirements

**Date:** 2026-12-08 · **Auditor:** Claude (AI), at Nicole's request · **Method:** every item was re-checked by running it or reading the file. "Verified" means executed, not just reviewed.

## Summary
| Result | Count |
|---|---|
| Already correct | 13 |
| Fixed in this audit | 8 |
| Outstanding (needs Nicole or is a known limit) | 7 |

## Already correct (verified)
| Area | How verified |
|---|---|
| Planted vs fixed results | Full suite run 5 times on 2026-12-08 after the test-code fixes (4 local + 1 fresh clone), plus CI: always 62 pass / 12 fail with all 5 planted defects caught, and 74/74 after fixes |
| Only defect-targeted tests fail | In every run, all 12 failures carry a planted-defect tag (D1–D5); no other test failed |
| Positive / negative / boundary coverage | Test inventory: every requirement R1–R9 has positive or boundary plus negative cases |
| Regression | The same suite runs on the fixed build and gates CI |
| API assertions | Each API test checks the status code, and the error code or field where relevant |
| SQL validation | 6 database checks query stored data directly (appointment row, slot state, reminder timing, duplicates, orphans, phone format) |
| Severity / priority | Defined in the test plan; each defect has both, with reasoning where they differ (D3) |
| Expected vs actual, evidence | Every report has both; the actual output was captured from the running app; D1 and D4 have screenshots |
| GitHub Actions | First run passed on a clean Ubuntu runner, with results identical to local |
| Fresh setup | Cloned from GitHub into an empty folder and followed the README: same results in 2 min 44 s. *Limit: browsers were already downloaded on this PC.* |
| Secrets | Scanned all commits for keys, tokens, passwords and private keys: none |
| Confidentiality | Scanned all commits for employer, client and personal names, emails and phone numbers: none. Test data uses example.test emails and 555 numbers |
| Disclosure | Planted defects, synthetic data and AI assistance are stated in the README, dashboard banner, defect reports and CONTRIBUTIONS.md |

## Fixed in this audit
| Finding | Fix |
|---|---|
| D1 reproduction steps used a hard-coded appointment id that only matched one capture, so a reader starting fresh would get a different id | Rewrote as a self-contained PowerShell script; ran it on a fresh start and it reproduced D1 |
| Keyboard accessibility test stopped halfway and never submitted the form | Now tabs through the fields in order, types the values, submits with Enter, and checks the booking screen appears |
| No standalone requirements traceability matrix (only the dashboard table) | `docs/traceability.md`, generated from the results |
| Dashboard number tiles and bar rows cramped on phone-width screens | Responsive layout below 600px; checked at 390px wide |
| README said "axe-core (WCAG 2.1 AA)", which could read as full compliance | Now says automated checks only, not a full audit; manual screen-reader pass listed as not done |
| "WebKit" could be read as real Safari testing | Wording now says Safari's engine, tested on Windows, not a real Mac or iPhone |
| CI warned that its actions use the retired Node 20 | Updated checkout and setup-node to v5; CI re-run passed 2026-12-08. upload-artifact@v5 still shows the warning (harmless; it runs on Node 24) |
| Missing recruiter pieces | Added the executive summary, demo script, interview questions, app screenshots, and publishing drafts |

## Outstanding
| Item | Owner | Why it matters |
|---|---|---|
| Exploratory session not executed | Nicole (learning session 4) | Required by the original brief; scripted tests can't replace it |
| UAT not executed | Nicole, role-played | The plan exists; results don't |
| Manual screen-reader (NVDA) pass not done | Nicole | Automated scans miss meaning and reading order |
| Nicole's own hands-on contributions: in progress | Nicole (learning sessions 1–3) | Tracked in CONTRIBUTIONS.md |
| No real Mac or iPhone testing | Known limit | Stated in README |
| No load, security or real notification-delivery testing | Known limit | Stated in the test plan as out of scope |

## Is it ready?
- **For publication:** published 2026-12-08 at Nicole's decision, after the history was reduced to one clean commit and re-scanned. Her hands-on sessions continue; CONTRIBUTIONS.md shows what is hers.
- **For technical interviews:** not yet. Nicole has not yet run or explained it herself. Estimated readiness after sessions 1–5: about 6 hours of practice.

## Commands to repeat the scans
```powershell
git log -p --all | Select-String -Pattern 'ghp_|gho_|github_pat_|AKIA|BEGIN .*PRIVATE KEY|api[_-]?key|passw(or)?d\s*[:=]'
git log -p --all | Select-String -Pattern '<employer>|<client names>|@gmail|@yahoo'   # fill in the names to look for
git log -p --all | Select-String -SimpleMatch $env:USERNAME   # your Windows username
```
