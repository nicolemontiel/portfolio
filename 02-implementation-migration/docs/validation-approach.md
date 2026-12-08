# How the migration is validated

## The checks
18 SQL files in `sql/validation/`. Each one starts with a header the runner reads:
```sql
-- id: V03
-- title: No two patients share an email, ignoring case and spaces
-- why: ...
-- expect: no rows          (or: all rows pass  |  info)
```
`scripts/validate.mjs` runs every file against the new database, with the staging database attached as `stg`. It compares each result to its `expect:` line and writes `results/validation.json`. Legacy row counts are read straight from the CSV files by the runner, not taken from the migration, so V01 is an independent count.

| Group | Checks |
|---|---|
| Counts | V01 reconciliation |
| Structure | V02 schema matches Project 01 |
| Duplicates | V03 emails, V04 same name + DOB flagged, V14 merged patients' appointments re-pointed |
| References | V05 orphans (by hand), V06 SQLite's own foreign-key check |
| Field rules | V07 email, phone, DOB, names, reason, status |
| Scheduling | V08 double-booking, V10 clinic hours and go-live, V11 slot open/closed, V12 reminders |
| Mapping | V09 status code coverage |
| Trace-back | V13 spot check of a fixed sample against the raw CSV text |
| Audit trail | V15 every rejection or merge has a logged reason |
| Scoring (synthetic data only) | V16 planted problems caught, V17 no false alarms |
| Information | V18 exceptions by type |

## Proving the checks work
A check that returns no rows proves nothing unless it *can* return rows. Two ways this project tests that:

**1. Naive control run (automatic, every run).** `migrate.mjs --naive` loads the same export with no cleaning rules, keeps legacy IDs, turns foreign keys off, and defaults unknown status codes to "booked". 11 of the 17 pass/fail checks fail on it. The 6 that pass there are V01, V02, V11, V14, V15 and V17. Those checks test things the naive load happens not to break: its counts balance (a reminder that balanced counts don't mean correct data), or they rely on exception logging it doesn't do.

**2. Break test (manual, done once on 2026-12-08 by Claude, in a scratch copy).** One rule was broken at a time, then everything was re-run:

| What was broken | Checks that failed | Caught? |
|---|---|---|
| Duplicate-merge rule PAT-07 switched off | V03, V04, V16 (120 of 128) | Yes |
| Clinic-hours rule APT-07 switched off | V16, V17 (safety-net rule APT-13 still kept the bad rows out) | Yes |
| Status map edited so WL → booked | V16 only (125 of 128) | **Only by the answer key** |
| Slots not closed after booking | V11 (811 rows) | Yes |
| Reminder at 23 h instead of 24 h | V12 (811 rows) | Yes |

**Blind spot, stated plainly:** V09 trusts the status map. If the map itself is wrong, V09 still passes. In a real migration there is no answer key, so the defence is human: the practice manager signs off the status map (configuration workbook) and UAT scenario U6 checks that waitlist entries don't appear on the schedule.

## Limits
- The planted problems were designed by the same AI that wrote the rules. That makes 128 of 128 a test of consistency, not proof that the rules would catch problems nobody thought of. Real exports surprise you, which is why the plan has two mock migrations and UAT.
- One fixed UTC offset is correct only because the window ends before daylight saving starts on 2027-03-14. A longer window needs a time-zone library.
- The email check uses the same pattern as the app's form. It does not prove an address can receive mail.
