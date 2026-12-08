# Requirements

Fictional clinic. Each requirement has an ID that the [traceability matrix](traceability-matrix.md) links to a validation check, a UAT scenario or a document.

## Business requirements
| ID | Requirement | Measure |
|---|---|---|
| BR-01 | Every future appointment that should move is on the new schedule at go-live | 0 unexplained missing appointments (V01, V15) |
| BR-02 | No patient is lost: every legacy record is loaded, merged or on a named work list | Reconciliation balances (V01) |
| BR-03 | Patients are not confused or spammed by the switch | No confirmation flood; reminders correct (V12) |
| BR-04 | The clinic keeps seeing patients the day after go-live | Front desk trained; schedule correct on day 1 |
| BR-05 | Duplicate patient records are not carried into the new system | 0 duplicate emails (V03); possible duplicates reviewed (V04) |

## Functional requirements
| ID | Requirement |
|---|---|
| FR-01 | Load providers through an agreed crosswalk; merge duplicate provider records; exclude inactive providers |
| FR-02 | Load patients with name, DOB, email and phone that meet the new system's own validation rules |
| FR-03 | Merge duplicates only on email + last name + DOB; flag same name + DOB for review |
| FR-04 | Create slots from the configured template; attach each appointment to its slot; close booked slots |
| FR-05 | Map legacy status codes through an agreed table; hold back unmapped codes |
| FR-06 | Reject appointments before go-live, outside clinic hours, or double-booked |
| FR-07 | Log every rejection, merge, correction and flag with a reason, and produce a work list with owners |
| FR-08 | Create 24-hour reminders for booked appointments; no confirmations for migrated appointments |
| FR-09 | Keep text that is cut (reasons over 200 characters) in the exception log |

## Non-functional requirements
| ID | Requirement | How it is met |
|---|---|---|
| NFR-01 | Repeatable: the same export gives the same result | Scripted, seeded, deterministic; `npm run determinism` proves it |
| NFR-02 | Fast enough for the cutover window (under 30 minutes, end to end) | About 2 seconds on a laptop for this volume (measured locally; not a production benchmark) |
| NFR-03 | Auditable: anyone can trace a new record to its legacy row | `*_xref` tables; spot check V13 |
| NFR-04 | Privacy: patient data stays on clinic-controlled machines; exports deleted after hypercare | Local SQLite files, git-ignored. Synthetic data here |
| NFR-05 | Reversible: legacy stays read-only and usable until hypercare ends | Rollback plan in go-live-checklist.md |
| NFR-06 | Accessible training material | Plain language, short steps |
