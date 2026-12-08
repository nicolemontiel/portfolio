# Hypercare plan

Fictional clinic; **not executed**. Period: 2027-01-12 to 2027-01-22 (two weeks).

## Support
- Implementation specialist on the floor 8–10 AM, Tuesday–Friday of week 1; on call after that.
- One shared issues log: date, who, what, severity, owner, status.
- Daily 10-minute check-in with the front desk lead; Friday summary to the practice manager.

## Severity
| Level | Example | Response |
|---|---|---|
| 1 Critical | Schedule wrong for a provider; patients can't be booked | Within 30 min; practice manager informed |
| 2 High | One patient's appointment missing or at the wrong time | Same day |
| 3 Medium | Reminder not received | Within 2 days |
| 4 Low | Training question, wording | Weekly round-up |

## Daily checks (SQL on production)
- V03 duplicate emails, V08 double-booking, V11 slot flags, V12 reminders. New bookings can create new problems, so these keep running.
- Possible-duplicate list: reviewed and closed.

## Exit criteria (all must be true)
- No Critical or High issue open for 3 business days
- Exception work list closed
- Front desk handles routine bookings without help
- Success criteria measured (success-criteria.md)
Then hand over to normal vendor support and close the project (M12).
