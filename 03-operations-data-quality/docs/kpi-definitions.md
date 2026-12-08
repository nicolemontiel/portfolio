# KPI definitions

One written definition per KPI, so every report uses the same numerator, denominator and exclusions. All KPIs run on the clean file (duplicates removed). Queries: `sql/`. Results: [kpi-results.md](kpi-results.md).

| KPI | Formula | Numerator | Denominator | Excluded | Query |
|---|---|---|---|---|---|
| **No-show rate** (primary) | No-shows ÷ (Completed + No-shows) | Status = No-show | Visits still booked at visit time that were kept or missed | Cancelled, Late cancel, Unknown status | 01, 02-09 |
| Late-cancel rate | Late cancels ÷ (Completed + No-shows + Late cancels) | Status = Late cancel (under 24 hours) | Visits still booked 24 hours before | Cancelled, Unknown | 01 |
| Cancellation rate | (Cancelled + Late cancel) ÷ known-status appointments | Both cancel types | All appointments with a known status | Unknown | 01 |
| Fill rate | Booked minutes ÷ available minutes | Minutes of Completed, No-show and Late cancel visits inside clinic hours | Provider session minutes from the schedule template, minus holidays and time off | Cancelled (slot was released), Unknown, outside-hours rows | 01, 02, 05 |
| Utilization | Completed minutes ÷ available minutes | Minutes of Completed visits inside clinic hours | Same as fill rate | Same as fill rate | 01 |
| Lead time | Visit date − booking date, in calendar days | | | Unknown booking date, Unknown status | 01, 03, 06 |
| Reminder coverage | Eligible kept-or-missed visits with reminder = Y ÷ those with Y or N | Reminder = Y | Booked 2+ days ahead, flag Y or N | Bookings under 2 days ahead (no reminder possible); July (flag Unknown) | 04, 05 |
| No-show rate by reminder | No-show rate within reminder = Y and reminder = N | | | Same as reminder coverage | 07, 08, 09 |
| Provider hours lost | (No-show + Late cancel minutes) ÷ 60 | | | | 01 |

## Choices worth knowing
- **Why late cancels are not in the no-show rate:** the patient did call, and the clinic might refill the slot. They are reported on their own and counted in "provider hours lost".
- **Why "eligible" for reminders:** a same-day booking can't get a 24-hour reminder. Including those would make "no reminder" look better than it is, because same-day visits rarely miss.
- **Why July is left out of reminder KPIs only:** its outcomes are fine; only its reminder flag is untrustworthy.
- **Fill rate vs utilization:** fill rate asks "was the time booked?"; utilization asks "was it used?". The gap between them is mostly no-shows and late cancels.
- **Known understatement:** December fill rate is low because visits on 29-31 December were never given a final status.
