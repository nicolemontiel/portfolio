# Current vs future workflow

Fictional clinic. Steps written the way the front desk describes them.

## Booking a sick visit
| Step | Today (legacy) | After go-live (new scheduler) | Change for staff |
|---|---|---|---|
| 1 | Patient phones at 8 AM; waits in the queue | Patient books online, or phones | Fewer calls; online bookings appear on their own |
| 2 | Staff search by name; often find two records | Search by email or name; duplicate emails are blocked | One record per patient |
| 3 | Pick a time on the paper-style grid; no check for double-booking | Only open slots are offered | Double-booking is not possible |
| 4 | Type a reason (no length limit) | Reason 1–200 characters | Keep reasons short; details go in the chart |
| 5 | Call the patient the day before to remind them | Reminder sent 24 hours ahead automatically | Reminder calls stop |

## Cancelling
| Step | Today | After go-live | Change |
|---|---|---|---|
| 1 | Patient calls; staff mark CAN or CXL | Patient cancels online more than 24 hours ahead, or calls | One cancel status |
| 2 | Staff free the slot by hand (sometimes forgotten) | Slot reopens automatically | No lost slots |
| 3 | Waitlist kept in WL entries on the schedule | Waitlist kept on a separate sheet (DEC-03) | New habit; covered in training |

## Pain points this removes, and new risks it adds
- Removes: double-booking, forgotten slot release, manual reminder calls, duplicate records.
- Adds: shared family emails need a workaround (DEC-05); waitlist moves off the scheduler; patients without an email cannot book online.
