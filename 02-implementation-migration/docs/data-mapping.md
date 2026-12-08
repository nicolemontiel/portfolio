# Data mapping specification

Legacy practice-management export (3 CSV files) → new scheduler (Project 01's schema, `../01-qa-clinic-scheduling/app/schema.sql`, unchanged).
Fictional clinic, synthetic data. Rule IDs match the comments in `migration/sql/` and the `rule_id` column of the exceptions table.

**Dispositions:** *rejected* = not loaded; goes on the work list. *merged* = folded into another record. *corrected* = loaded after an automatic fix that is logged. *flagged* = loaded, but a person must review it.

## Pipeline
| Step | File | What happens |
|---|---|---|
| Load raw | `scripts/migrate.mjs` | Each CSV is copied into a `raw_*` table as text, exactly as exported. Nothing is changed. |
| 1. Stage | `migration/sql/01_stage.sql` | Text is parsed into typed, normalized columns. No rows are dropped, so V01 can prove nothing was lost. |
| 2–4. Rules | `02_providers.sql`, `03_patients.sql`, `04_appointments.sql` | Each rule writes its findings to `exceptions`. Cross-reference tables (`*_xref`) record each legacy row's outcome and its new ID. |
| 5. Load | `05_load_target.sql` | Loaded rows are inserted into the new schema with foreign keys ON. Slots are built from the slot template. |

## Providers: `providers.csv` → `providers`
| Legacy field | New field | Transform | Validation / rule |
|---|---|---|---|
| PROV_ID | `providers.id` (new sequence) | Crosswalk `migration/config/provider-crosswalk.csv` | PRV-03: active provider with no crosswalk entry → rejected |
| PROV_NAME | `providers.name` | Replaced by the agreed name in the crosswalk (e.g. "REYES, ANA MD" → "Dr. Ana Reyes") | PRV-02: two legacy IDs for one person → later ID merged (DEC-08) |
| SPECIALTY | `providers.specialty` | From the crosswalk ("Family Med" → "Family Medicine") | |
| ACTIVE | (not stored) | | PRV-01: `N` → rejected; their appointments go to the work list |

## Patients: `patients.csv` → `patients`
| Legacy field | New field | Transform | Validation / rule |
|---|---|---|---|
| PAT_ID | `patients.id` (new sequence) | `patient_xref` keeps legacy → new | |
| FIRST_NAME, LAST_NAME | `first_name`, `last_name` | Trim spaces | PAT-10: 1–50 characters each, else rejected |
| DOB (MM/DD/YYYY) | `dob` (YYYY-MM-DD) | Reorder parts | PAT-05: not a real date → rejected. PAT-06: after the export date or before 1900 → rejected |
| EMAIL | `email` | Trim, lower-case (DEC-09) | PAT-01 blank → rejected. PAT-02 fails `^[^\s@]+@[^\s@]+\.[^\s@]+$` (the app's own pattern) → rejected |
| EMAIL + LAST_NAME + DOB | (identity) | | PAT-07: same normalized email, last name and DOB as an earlier record → merged into it (DEC-02) |
| EMAIL | (uniqueness) | | PAT-08: same email as an earlier, *different* person → rejected (DEC-05 open) |
| FIRST + LAST + DOB | (identity) | | PAT-09: same as an earlier record but different email → loaded and flagged; never auto-merged |
| HOME_PHONE | `phone` (10 digits) | Strip spaces, dashes, dots, brackets, `+`; drop a leading country code 1 | PAT-03: not 10 digits → rejected. PAT-04: valid but not `NNN-NNN-NNNN` → loaded, logged as corrected |
| CREATED | `created_at` | `YYYY-MM-DDT12:00:00.000Z` (legacy has no time) | Blank → export date |

## Appointments: `appointments.csv` → `slots`, `appointments`, `notifications`
| Legacy field | New field | Transform | Validation / rule |
|---|---|---|---|
| APPT_ID | `appointments.id` (new sequence) | `appt_xref` keeps legacy → new | |
| PAT_ID | `patient_id` | Via `patient_xref`; merged duplicates point to the surviving record | APT-01 unknown ID → rejected. APT-02 patient rejected → appointment held too (knock-on) |
| PROV_ID | slot's `provider_id` | Via `provider_xref` (104 → Dr. Ana Reyes) | APT-03 unknown ID → rejected. APT-04 provider not set up (retired) → rejected |
| PROV_DISPLAY | (not stored) | | APT-12: name text disagrees with PROV_ID → loaded by ID, flagged |
| APPT_DATE + APPT_TIME | `slot_id` → `slots.starts_at` (UTC ISO) | "02:00 PM" → 14:00; clinic time + 6 h = UTC (no daylight-saving change inside the window) | APT-08 unreadable → rejected. APT-06 before go-live → rejected. APT-07 not on the slot template (Mon–Fri, 9–11 and 1–4 starts, on the hour) → rejected |
| (slot) | `slots.is_open` | 0 if a booked appointment holds it, else 1 | APT-09: second booked appointment on the same provider and time → rejected (earliest legacy ID keeps the slot). APT-14: patient booked twice at once → rejected |
| STATUS_CD | `status` | `migration/config/status-map.csv`: SCH, CNF → booked; CAN, CXL → cancelled | APT-05: no mapping (WL, TEL, PEND) → rejected (DEC-03) |
| REASON | `reason` | Trim | APT-10: over 200 characters → cut to 197 + "..."; full text kept in `exceptions.original_value` (DEC-06). APT-11 blank → "Not recorded in legacy system" |
| CREATED_DT | `created_at` | As for patients | |
| (none) | `notifications` | One `reminder_24h`, `scheduled`, at start − 24 h, for each booked appointment | No `confirmation` rows (DEC-04) |

## Not migrated
Visit history before go-live (DEC-01), waitlist and phone holds (DEC-03), the retired provider (PRV-01).
