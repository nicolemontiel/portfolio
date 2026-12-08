# Test strategy and plan: Maple Ridge appointment scheduling

Fictional clinic, synthetic data, independent portfolio project.

## 1. Product and testing objectives
**Product goal:** patients can create an account, book a visit with a provider, see their appointments, and cancel online more than 24 hours ahead. A confirmation and a 24-hour reminder are scheduled for every booking.

**Testing objectives**
1. Confirm each requirement (R1–R9) with at least one positive and one negative or boundary test.
2. Confirm that stored data matches what the API reports. A "201 Created" is not enough on its own.
3. Find defects that would harm patients, clinic capacity or data quality before release.
4. Give a clear go/no-go recommendation based on criteria written down before testing.

## 2. Requirements in scope
| ID | Requirement |
|---|---|
| R1 | Registration requires first name, last name, valid email, date of birth and phone |
| R2 | No duplicate patients: email is unique, ignoring letter case |
| R3 | Phone is exactly 10 digits (formatting ignored); date of birth is real, ≥ 1900-01-01, ≤ today |
| R4 | Slot search returns only open, future times for the chosen provider and date; bad input returns 400 |
| R5 | Booking needs a known patient and an open, future slot; a patient cannot hold two visits at the same time |
| R6 | Reason for visit: required, 1–200 characters |
| R7 | Online cancel only when the visit is more than 24 hours away; the time goes back on the schedule |
| R8 | Database matches the API: appointment row, slot closed or reopened, confirmation and reminder scheduled or cancelled |
| R9 | WCAG 2.1 A/AA on both screens; the registration form works by keyboard |

**Out of scope:** login and passwords, payments, real email or SMS delivery (notifications are checked as scheduled records only), load testing, security penetration testing. Each is a real gap and would need its own plan in a production project.

## 3. Approach (test levels)
| Level | Tool | What it proves | Why this level |
|---|---|---|---|
| API | Playwright `request` | Business rules, status codes, error messages | Fast and stable. Most rules live here, so most tests live here |
| Database | SQL via `node:sqlite` | Stored data is right after each action | Catches "API said OK but data is wrong" (D1 was caught this way too) |
| UI end-to-end | Playwright, 4 browser projects | The patient's real path works on each browser | Few tests, because UI tests are slower and more brittle |
| Accessibility | axe-core + keyboard test | WCAG A/AA rules a machine can check | Automated tools catch only part of accessibility issues, so a manual screen-reader pass is planned |
| Exploratory | Human, time-boxed charter | Problems nobody thought to script | See [exploratory-charter.md](exploratory-charter.md) |
| UAT | Clinic staff scenarios | It fits how the front desk actually works | See [uat-plan.md](uat-plan.md) |

This shape (many API tests, few UI tests) is the "test pyramid". It keeps the suite fast (about 1–2 minutes for 74 runs) and makes failures easy to locate.

## 4. Test design techniques
- **Equivalence partitioning:** valid vs invalid emails, known vs unknown IDs.
- **Boundary-value analysis:** reason length 0/1/199/200/201; phone 9/10/11 digits; date of birth 1899-12-31/1900-01-01/today/tomorrow; cancellation at 23.9 vs 24.1 hours.
- **State transitions:** slot open → booked → cancelled → open again.
- **Negative testing:** missing fields, malformed JSON, double-booking, cancelling twice.
- **Data validation with SQL:** orphan check, duplicate check, slot/appointment consistency.

## 5. Environments
| Item | Value |
|---|---|
| OS | Windows 11 (local); Ubuntu (GitHub Actions, once pushed) |
| Runtime | Node 24 (built-in `node:sqlite`, no database server needed) |
| Browsers | Chromium, Firefox, WebKit (Safari engine), mobile Chrome viewport (Pixel 7) |
| Test data | Synthetic only. Emails use the reserved `example.test` domain; phones use 555 numbers |
| Isolation | Fresh database per run; UI tests reset demo data first; one worker so tests never compete for a slot |

## 6. Entry and exit criteria
**Entry:** build starts and `/api/health` responds; requirements R1–R9 agreed; test data available.
**Exit (release):**
1. No open Critical or High defects.
2. Automated pass rate ≥ 98%.
3. Every requirement has executed tests.
4. No automated accessibility violations.
5. Exploratory session, screen-reader pass and UAT complete.

The dashboard checks criteria 1–4 automatically from the results. Criterion 5 is tracked by hand.

## 7. Severity and priority
| Severity | Meaning |
|---|---|
| Critical | Data loss, security exposure, or the core flow is down for everyone; no workaround |
| High | Core flow is wrong or data is corrupted for many users; workaround is poor |
| Medium | Feature works but wrongly for some users or inputs; workaround exists |
| Low | Cosmetic or very limited impact |

| Priority | Meaning |
|---|---|
| P1 | Fix before release |
| P2 | Fix before release unless the product owner accepts the risk in writing |
| P3 | Fix in the next planned release |

Severity is about harm and priority is about timing, so they can differ. D3 is High severity but P2, because it needs a specific action to trigger.

## 8. Risks to the testing itself
| Risk | Mitigation |
|---|---|
| Time-based tests (24-hour rule) become flaky near midnight or DST changes | Slots are created relative to "now" through a test hook, with 0.1-hour margins |
| Shared data makes tests depend on each other | Unique synthetic patient per test; one worker; UI reset |
| Automated a11y gives false confidence | Manual NVDA pass is an exit criterion |
| Test hooks leak into production | `TEST_HOOKS` is off by default and documented as test-only |

## 9. Regression strategy
The full suite runs on every push (GitHub Actions workflow included). It runs against the corrected build, which must pass, and against the seeded build, which is reported but not gated. When a defect is fixed, the tests tagged with its ID become its regression tests.
