# Cleaning rules

Applied in this order by `scripts/clean_data.py`. Counts for each rule are in [data-quality-assessment.md](data-quality-assessment.md) and `results/cleaning_log.json`.
Principle: **fix what can be fixed with certainty, label what can't, and delete only true duplicates.** A KPI leaves out a row only when that row's problem would distort that KPI.

| Rule | Problem | Action | Why |
|---|---|---|---|
| R01 | Exact duplicate rows | Remove all but the first copy | Every field is identical, so the copies add nothing and would double-count visits. |
| R02 | Same appointment re-imported under a new ID (same patient, provider, start, booking time and type) | Keep the lowest ID, remove the rest | Two different appointments cannot share a booking time to the minute. The later ID came from a re-import. |
| R03 | Provider name variants | Match on the provider's last name (titles and punctuation removed) and replace with the roster name and ID | Last names are unique on the roster. A name that matched no one, or more than one person, would be kept as Unknown provider (none did). |
| R04 | Three timestamp formats | Convert UTC (`…Z`) to clinic local time using real daylight-saving rules; read US format as local; output `YYYY-MM-DD HH:MM` | Times must be on one clock before any time check. Read as local, UTC times would put late-afternoon visits after closing. |
| R05 | End time before start time | Set end = start + the standard length for the appointment type | The start time drives the schedule and the reminder, so it is trusted. Every type has one standard length. |
| R06 | Visit outside clinic hours | Keep, flag (`start_in_clinic_hours = 0`), leave out of fill-rate minutes only | The true time can't be recovered, but the outcome (attended or not) and dates are still usable. |
| R07 | Status typos and variants | Map to Completed, No-show, Cancelled, Late cancel (case, spaces and dashes ignored; known misspelling "Compelted" mapped) | The intent is clear. Anything unrecognized would become Unknown (none did). |
| R08 | Blank status | Set to Unknown; leave out of rate KPIs | Guessing an outcome would bias the no-show rate. |
| R09 | Visit date passed but status still Scheduled | Set to Unknown; leave out of rate KPIs | The outcome was never recorded. In real work: ask the front desk to reconcile, then re-run. |
| R10 | Blank booking channel | Portal rows → Online (flag `channel_imputed = 1`); other rows → Unknown | In the raw data every portal row with a channel says Online, and no other row does (evidence table in the assessment). |
| R11 | Blank booked-at time | Keep; lead time Unknown; leave out of lead-time KPIs | The visit and outcome are still valid. |
| R12 | Reminder flag in a month that fails the timeliness check (July) | Set to Unknown; leave out of reminder KPIs | July's recorded reminder rate fell to under 5% while no-shows did not rise. That points to a recording failure, not a real change. |

## What was not done
- No row was deleted for a missing value.
- No outcome, lead time or channel was guessed with a model.
- Outside-hours times were not "corrected" to a nearby slot.
