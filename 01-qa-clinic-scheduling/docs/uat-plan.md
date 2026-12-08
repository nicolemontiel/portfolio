# User acceptance test (UAT) plan (planned, not yet executed)

**Who:** two front-desk staff and one patient volunteer (roles are fictional for this portfolio project).
**When:** after the regression run passes and the release is "Ready for UAT".
**Goal:** confirm the scheduler fits real clinic work. "It meets the spec" is not enough on its own.

| # | Scenario (written the way staff talk) | Accept if | Result | Tester / date |
|---|---|---|---|---|
| U1 | A new patient books a sick visit for tomorrow afternoon from their phone | Booked in under 3 minutes without help; confirmation shown | | |
| U2 | A parent cancels Thursday's visit on Monday | Cancel works; the time shows as open for the next patient | | |
| U3 | A patient tries to cancel 2 hours before the visit | Clear message to call the clinic; nothing changes | | |
| U4 | A returning patient signs up again with a capitalized email | Told an account exists; no second record | | |
| U5 | A screen-reader user books a visit with NVDA | Every field is announced with its name; booking succeeds | | |
| U6 | Front desk checks tomorrow's schedule after 3 cancellations | All 3 times show as open | | |

**Sign-off:** clinic operations lead signs when U1–U6 pass, or when failures have an agreed fix date.
**Defects found in UAT** go into defect-reports.md with the scenario number.
