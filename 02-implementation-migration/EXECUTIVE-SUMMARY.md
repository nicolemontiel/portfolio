# Executive summary: scheduler data migration, mock migration 1

**Independent portfolio project by Nicole Montiel.** Fictional clinic (Maple Ridge Family Clinic), synthetic data, built with AI assistance (see CONTRIBUTIONS.md).

## The question
Can the clinic move its patients, providers and future appointments from the old system to the new scheduler, without losing anyone or corrupting the schedule? And is it ready to switch on 2027-01-11?

## The answer
**The data move works. The clinic is not ready to switch yet.**

| | Result |
|---|---|
| Records in the old system's export | 1,469 |
| Moved over | 1,331 |
| Duplicates combined | 9 (8 patients, 1 provider) |
| Held back for staff to fix, each with a reason | 129 |
| Records lost or unexplained | 0 |
| Planted data problems found | 128 of 128, with no false alarms |

## What staff need to do before go-live
| Problem | Business impact | Owner |
|---|---|---|
| 27 patients have a missing or bad email, phone or birth date; 63 of their appointments wait with them | Those patients can't be booked or reminded | Front desk lead |
| 6 appointments double-booked, 5 with a retired doctor | Two patients arriving for one slot; visits with nobody to see them | Front desk lead, practice manager |
| Families share one email, but the new system needs one each | 3 patients held; a decision is needed | Practice manager |
| 8 waitlist and phone-hold entries have no place in the new system | Must be kept on a separate list | Practice manager |

Then three steps remain: front-desk acceptance testing, training, and a rehearsal of the switch-over and the way back.

## How it was checked
- 18 database checks run after every migration. Counts must balance, and no record may break the new system's own rules.
- The same checks run on a deliberately careless load, where 11 of them fail. So they really catch problems.
- Go-live criteria were written before the run, so the "not ready" call is not a judgment made after seeing the results.

## Honest notes
- Every data problem was **planted on purpose** so the checks can be scored. A real export will hold surprises, which is why the plan includes a second trial run.
- Dates, people, risks and decisions are role-played. Only the data migration and its checks were actually run.
