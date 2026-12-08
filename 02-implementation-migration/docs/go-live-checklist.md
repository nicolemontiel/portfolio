# Go-live checklist and rollback plan

Fictional clinic; **not executed**. Go-live: Monday 2027-01-11 (no patient appointments that day, DEC-07).

## Before (go/no-go meeting 2027-01-07): all must be true
- [ ] Mock migration 2 passed: V01–V15 pass on a fresh export
- [ ] Exception work list: every item fixed or has an agreed workaround
- [ ] Open decisions closed (DEC-05)
- [ ] UAT U1–U8 signed off
- [ ] Training exercises done by every scheduler
- [ ] Rollback rehearsed and timed in M8
- [ ] Configuration workbook signed

## Cutover timeline
| When | Step | Owner | Done |
|---|---|---|---|
| Fri 2027-01-08 17:00 | Freeze legacy booking; start paper change log | Front desk lead | |
| Fri 17:30 | Final legacy export (CSV); record file row counts | Implementation specialist | |
| Sat 2027-01-09 | Run migration; run validation; fix and re-run if needed | Implementation specialist | |
| Sun 2027-01-10 | Load into production; re-run V01–V15 on production | Implementation specialist | |
| Mon 2027-01-11 08:00 | Go / rollback decision | Practice manager | |
| Mon 09:00–15:00 | Staff walk-through on the live system; enter paper change log; reassign work-list items | Front desk lead | |
| Mon 16:00 | Print Tuesday's schedule as a backup | Front desk lead | |
| Tue 2027-01-12 | First patients; hypercare starts | All | |

## Rollback plan
**Trigger (any one):** a V01–V15 check fails on production and can't be fixed by Mon 06:00 · more than 2% of Tuesday's appointments wrong in the walk-through · the new system unavailable for over 2 hours on go-live day.
**Decision:** practice manager, by 12:00 Monday.
**Steps:**
1. Turn off online booking and notifications in the new system (no patient messages).
2. Unfreeze the legacy system. It was never changed, so no data needs restoring.
3. Enter the paper change log into legacy.
4. Tell staff (stand-up) and post the patient notice update.
5. Fix the cause; schedule a new cutover date.
**Time to roll back:** under 1 hour (to be confirmed in the M8 rehearsal).
**Point of no return:** Tuesday 08:00, when the first new bookings are made in the new system. After that, fix forward.
