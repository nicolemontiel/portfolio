# User acceptance test (UAT) plan: NOT YET EXECUTED

**Status: planned, not executed.** Front-desk roles are fictional and role-played. No results are filled in.
**When:** milestone M6, after mock migration 1 passes its data checks.
**Who:** front desk lead plus two schedulers; one provider for U3.
**Data:** the migrated test database from the latest mock migration.
**Goal:** confirm the migrated schedule is right *for the way the clinic works*. Passing SQL checks is not enough on its own.

| # | Scenario (how staff would say it) | Accept if | Result | Tester / date |
|---|---|---|---|---|
| U1 | "Pull up next Tuesday for Dr. Okafor and compare it to the legacy screen." | Same patients at the same times; no extras | | |
| U2 | "A patient who booked in November calls to check her February visit." | Found by name or email; right time and provider | | |
| U3 | "Dr. Reyes checks her first week." | All her visits are there, including ones booked under her old duplicate record | | |
| U4 | "Search for a patient we know had two records." | One record, with all appointments; reviewers see the possible-duplicate list | | |
| U5 | "Book a new patient into an open slot on a migrated day." | Only truly open slots are offered; no double-booking | | |
| U6 | "Where are this week's waitlist patients?" | Not on the schedule; listed on the waitlist sheet (DEC-03) | | |
| U7 | "Did any patient get a message when we switched?" | No confirmations sent; reminders scheduled 24 h ahead | | |
| U8 | "Open an appointment whose reason was cut short." | Ends in "..."; full text found in the exception log | | |

**Pass rule:** U1–U8 pass, or each failure has an agreed fix date before mock migration 2.
**Sign-off:** front desk lead, then practice manager.
**Defects found:** logged with the scenario number and fed back into the mapping spec.
