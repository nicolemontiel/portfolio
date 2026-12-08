# Defect reports

**Build under test:** release candidate (`SEEDED_DEFECTS=1`), run 2026-12-08 on Windows 11, Node 24.
**Disclosure:** D1–D5 were planted on purpose for this portfolio exercise (see [seeded-defects.md](seeded-defects.md)). F-01 was not planted; it turned up while I was building the cross-browser suite.
Every "Actual" block below is real output captured from the running build. It is not invented.

Severity = how much harm the defect causes. Priority = how soon to fix it. Definitions are in [test-strategy-and-plan.md](test-strategy-and-plan.md#severity-and-priority).

---

## D1
**Cancelling an appointment does not return the time slot to the schedule**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| High | P1 | R7 | TC-API-18, TC-DB-03, TC-UI-06 (all 4 browsers) | Verified fixed in regression run |

**Steps to reproduce** (fresh start: `npm start`, then PowerShell; slot 60 is 3+ days ahead, outside the 24-hour cancel window)
```powershell
$B = "http://localhost:3000/api"
$p1 = Invoke-RestMethod "$B/patients" -Method Post -ContentType application/json -Body '{"firstName":"Ana","lastName":"One","email":"ana.one@example.test","dob":"1990-01-01","phone":"4045550101"}'
$p2 = Invoke-RestMethod "$B/patients" -Method Post -ContentType application/json -Body '{"firstName":"Ben","lastName":"Two","email":"ben.two@example.test","dob":"1990-01-01","phone":"4045550102"}'
$a  = Invoke-RestMethod "$B/appointments" -Method Post -ContentType application/json -Body (@{patientId=$p1.id; slotId=60; reason="Checkup"} | ConvertTo-Json)
Invoke-RestMethod "$B/appointments/$($a.id)/cancel" -Method Post          # 1. cancel it
Invoke-RestMethod "$B/appointments" -Method Post -ContentType application/json -Body (@{patientId=$p2.id; slotId=60; reason="Checkup"} | ConvertTo-Json)   # 2. rebook
```

**Expected:** the rebooking returns `201`, because the cancelled time is open again. (Verified 2026-12-08 on a fresh start: PowerShell shows the 409 as a red "(409) Conflict" error. That error is the defect.)
**Actual** (captured 2026-12-08; in that capture the appointment happened to get id 2):
```
POST /api/appointments/2/cancel  -> {"id":2,"status":"cancelled"} [HTTP 200]
POST /api/appointments (slot 60) -> {"error":{"code":"slot_taken",...}} [HTTP 409]
SQL: SELECT id, is_open FROM slots WHERE id = 60;  -> (60, 0)
```
**Impact:** every cancellation silently removes a bookable time. The clinic loses capacity without knowing it.
**Evidence:** [D1_TC-UI-06_chromium.png](evidence/D1_TC-UI-06_chromium.png) (also firefox, webkit, mobile-chrome).
**Root cause (for dev):** the cancel handler updates `appointments.status` but never sets `slots.is_open = 1`.

---

## D3
**Duplicate-patient check is case-sensitive, so one email creates two patient records**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| High | P2 | R2 | TC-API-06, TC-DB-04 | Verified fixed |

**Steps:** register `pat.rivera@example.test`, then register again as `Pat.Rivera@example.test` with the same name and date of birth.
**Expected:** the second request returns `409 duplicate_email`.
**Actual:**
```
{"id":1} [HTTP 201]
{"id":2} [HTTP 201]
SQL: SELECT lower(email), COUNT(*) FROM patients GROUP BY lower(email) HAVING COUNT(*) > 1;
     -> ('pat.rivera@example.test', 2)
```
**Impact:** one person, two charts. Their history is split, reminders can be duplicated, and staff may not see a booking.
**Why High, not P1:** it needs a specific user action (different capitalization) to trigger, while D1 happens on every cancellation.
**Follow-up for data team:** existing records need a duplicate-merge review after the fix ships (the SQL above finds them).

---

## D4
**"Reason for visit" field has no programmatic label**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| Medium | P2 | R9 (WCAG 2.1: 1.3.1, 4.1.2) | TC-A11Y-02 (axe-core) | Verified fixed |

**Steps:** register, open the booking screen, run axe-core (or inspect the field).
**Expected:** the textarea has a `<label for="reason">`.
**Actual:** the page serves `<span class="label">Reason for visit</span>`, which looks the same but is not connected to the field. axe reports a `label` violation on `#reason`.
**Impact:** screen-reader users hear "edit text, blank" with no name. They cannot book on their own.
**Evidence:** [D4_TC-A11Y-02_chromium.png](evidence/D4_TC-A11Y-02_chromium.png)

---

## D5
**Slot search returns HTTP 500 for unreadable date input**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| Medium | P3 | R4 | TC-API-11 (2 of 3 inputs) | Verified fixed |

**Steps:** `GET /api/slots?providerId=1&date=tomorrow`
**Expected:** `400 invalid_date` with a clear message.
**Actual:**
```
date=tomorrow    -> {"error":{"code":"server_error","message":"Something went wrong."}} [HTTP 500]
date=2026-13-01  -> HTTP 500
date=12/09/2026  -> {"error":{"code":"invalid_date",...}} [HTTP 400]   (handled correctly)
```
**Note:** the defect is partial. Inputs the JavaScript date parser can read (like `12/09/2026`) are handled correctly. Only unreadable ones crash. The test design covered both kinds, which is why the report can say this precisely.
**Impact:** a 500 looks like an outage in monitoring and gives the user no guidance.

---

## D2
**Reason for visit accepts 201 characters (limit is 200)**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| Low | P3 | R6 | TC-API-17 (boundary-value set 0/1/199/200/201) | Verified fixed |

**Steps:** book with a reason of exactly 201 characters.
**Expected:** `400 validation_error`. **Actual:** `201 Created`; the 201-character reason is stored.
**Impact:** low on its own. It shows the API and the UI counter ("/200") disagree, which usually means other limits drift too.
**Root cause:** off-by-one in the length check.

---

## F-01 (not planted)
**Date filter did not refresh available times in WebKit**
| Severity | Priority | Requirement | Found by | Status |
|---|---|---|---|---|
| Medium | P2 | R4 | TC-UI-04 / TC-UI-06, WebKit project only | Fixed in both builds |

**What happened:** in WebKit, filling the date field fired an `input` event but no `change` event. The page only listened for `change`, so the list of times never reloaded.
**How it was isolated:** the tests failed only in WebKit. Trace showed no `/api/slots` request after the date changed. Chromium and Firefox sent one.
**Fix:** the page listens to both `input` and `change`, and reloads only when the value actually changes.
**Limit:** I confirmed this with Playwright's WebKit build on Windows, not on a physical Mac or iPhone running Safari.
**Also found in the same investigation:** a timing race in my own test (it read the old list of times before the new list loaded). Fixed in the test by waiting for the slot request. This was a test defect, not an app defect.
