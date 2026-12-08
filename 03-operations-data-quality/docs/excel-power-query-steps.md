# Repeating the cleanup in Excel Power Query

> **Not executed by the builder.** These steps were written to mirror `scripts/clean_data.py`, but nobody has run them in Excel yet. Treat them as a guide to test, not a verified procedure. (The finished workbook `excel/maple_ridge_no_shows.xlsx` was built with Python/openpyxl, not Power Query.)

Use Excel for Microsoft 365 or Excel 2021+. File: `data/raw/appointments_raw.csv`.

## 1. Load the file as text
Data → Get Data → From Text/CSV → choose the file → **Transform Data**. In Power Query, select all columns → Transform → Data Type → **Text** (stop Excel guessing dates in three formats).

## 2. Remove exact duplicates (R01)
Select all columns → Home → Remove Rows → **Remove Duplicates**. Expect 150 fewer rows.

## 3. Parse timestamps into one local format (R04)
Add Column → Custom Column `start_local`:
```
let t = [appt_start] in
  if Text.EndsWith(t, "Z") then
    DateTimeZone.ToLocal(DateTimeZone.From(t))  // converts using this PC's time zone; set the PC to US Central or adjust
  else if Text.Contains(t, "/") then
    DateTime.FromText(t, [Format="MM/dd/yyyy hh:mm tt", Culture="en-US"])
  else
    DateTime.FromText(t, [Format="yyyy-MM-dd HH:mm", Culture="en-US"])
```
Repeat for `appt_end` and `booked_at` (keep blank `booked_at` as null). Note: `DateTimeZone.ToLocal` uses the computer's time zone, which is a known difference from the Python version (which always uses US Central rules).

## 4. Remove re-imported records (R02)
Sort by `appointment_id` ascending. Then Home → Remove Rows → Remove Duplicates on `patient_id`, `provider_name_clean` (from step 5), `start_local`, `booked_local`, `appointment_type`. Do step 5 first. Expect 60 fewer rows.

## 5. Standardize provider names (R03)
Add a Custom Column `provider_name_clean`:
```
let n = Text.Lower([provider_name]) in
  if Text.Contains(n, "okafor") then "Dr. Amara Okafor"
  else if Text.Contains(n, "reyes") then "Dr. Daniel Reyes"
  else if Text.Contains(n, "brooks") then "Dr. Helen Brooks"
  else if Text.Contains(n, "lee") then "Marcus Lee, NP"
  else if Text.Contains(n, "alvarez") then "Sofia Alvarez, PA"
  else "Unknown provider"
```
Caution: "lee" also matches inside other words; the Python version matches whole words only. Check with a filter on the result.

## 6. Map status (R07, R08, R09)
Custom Column `status_key` = `Text.Lower(Text.Remove([status], {" ", "-"}))`. Then a conditional column:
completed/compelted → Completed · noshow → No-show · cancelled/canceled → Cancelled · latecancel/latecancellation → Late cancel · scheduled with start before 2026-01-02 08:00 → Unknown · blank → Unknown.

## 7. Fix end before start (R05)
Merge with `data/reference/appointment_types.csv` on `appointment_type`. Custom Column: `if [end_local] < [start_local] then [start_local] + #duration(0, 0, [standard_minutes], 0) else [end_local]`.

## 8. Flag outside clinic hours (R06)
Custom Column `start_in_clinic_hours` = `if Time.From([start_local]) >= #time(8,0,0) and Time.From([end_local]) <= #time(17,0,0) then 1 else 0`.

## 9. Channel and reminder (R10, R12)
- `booking_channel`: if blank and `source_system` = "PORTAL" then "Online"; if blank otherwise then "Unknown".
- `reminder_sent`: if `Date.Month([start_local]) = 7` then "Unknown" else as is. (In Python, July is found by a rule, not hard-coded. Here it is typed in after checking a PivotTable of reminder rate by month.)

## 10. Lead time
Custom Column `lead_time_days` = `if [booked_local] = null then null else Duration.Days(Date.From([start_local]) - Date.From([booked_local]))`.

## 11. Load and check
Close & Load to a table. Build a PivotTable: rows = status, values = count. Expected (from the Python run): 14,638 rows; Completed 10,749; No-show 1,587; Cancelled 1,658; Late cancel 438; Unknown 206. If the counts differ, compare row by row with `data/clean/appointments_clean.csv`.
