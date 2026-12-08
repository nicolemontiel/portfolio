# Data dictionary

Fictional clinic, synthetic data. All times are clinic local time (US Central rules) after cleaning.

## Raw extract: `data/raw/appointments_raw.csv`
One row per appointment record as exported. All fields arrive as text. Problems in this file were planted on purpose ([disclosure](planted-issues.md)).

| Field | Meaning | Expected values | Known problems |
|---|---|---|---|
| appointment_id | Record ID from the scheduling system | `A` + 6 digits, unique | Repeated on exact duplicate rows; re-imported records got a new `A9…` ID |
| patient_id | Synthetic patient ID | `MR` + 6 digits | None |
| provider_name | Provider, typed by staff | One of 5 roster names | Case, titles and "Last, First" variants |
| appointment_type | Visit type | Annual Physical, New Patient, Follow-up, Same-day Sick, Telehealth | None |
| booking_channel | How the visit was booked | Phone, Online, In person | Some blank |
| source_system | System that exported the row | EHR (phone and desk bookings), PORTAL (online bookings) | None |
| booked_at | When the booking was made | Date and time | Some blank; three formats |
| appt_start | Visit start | Date and time, Mon-Fri 08:00-17:00 | Three formats (local, UTC, US); some impossible times |
| appt_end | Visit end | After start | Some before start |
| status | Outcome | Completed, No-Show, Cancelled, Late Cancel, Scheduled | Typos and case variants; some blank; some never updated |
| reminder_sent | 24-hour text reminder sent | Y, N | July values not trustworthy |

## Clean file: `data/clean/appointments_clean.csv` (and table `appointments` in SQLite)
One row per real appointment (duplicates removed). Built by `scripts/clean_data.py` using [cleaning-rules.md](cleaning-rules.md).

| Field | Meaning |
|---|---|
| appointment_id | Kept ID (the lowest when a record was re-imported) |
| raw_row | 0-based data row in the raw file this row came from (traceability) |
| patient_id | As raw |
| provider_id, provider_name | Roster ID (PR01-PR05) and standard name |
| appointment_type | As raw |
| booking_channel | Phone, Online, In person, or Unknown |
| channel_imputed | 1 = channel was blank and set to Online because the row came from the portal |
| source_system | As raw |
| booked_at, appt_start, appt_end | Local time, `YYYY-MM-DD HH:MM`; booked_at blank when unknown |
| appt_date, appt_month, day_of_week | Derived from appt_start |
| start_in_clinic_hours | 0 = recorded time is outside clinic hours (data-entry error); left out of fill rate |
| duration_min | End minus start, in minutes |
| lead_time_days | Calendar days from booking date to visit date; blank when booked_at is unknown |
| lead_time_band | 0-1, 2-7, 8-14, 15-30, 31+ days, or Unknown |
| reminder_sent | Y, N, or Unknown (July) |
| reminder_eligible | 1 = booked 2+ days ahead, so a 24-hour reminder was possible |
| status | Completed, No-show, Cancelled, Late cancel, Unknown |
| status_note | Why a status is Unknown: `blank in source` or `still Scheduled after the visit date` |
| dq_flags | Every check this row failed in the raw file, separated by `;` (see [data-quality-assessment.md](data-quality-assessment.md)) |

## Reference files: `data/reference/`
| File | Contents |
|---|---|
| providers.csv | Roster: provider ID, name, role, working weekdays |
| provider_schedule.csv | Bookable sessions per provider and weekday (08:00-12:00 and 13:00-17:00) |
| clinic_closures.csv | Clinic holidays in 2025 |
| provider_time_off.csv | Provider vacation days |
| appointment_types.csv | Standard length per appointment type |

## Other tables in `data/clean/clinic.db`
`appointments_raw` holds the raw extract exactly as received (all text, plus `raw_row`), for practice queries. The reference files are loaded as tables with the same names.
