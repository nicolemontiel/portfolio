# Root-cause analysis: why no-shows are high and why reports disagree

Fictional clinic, synthetic data. The behaviour patterns below were **designed into the data generator** ([disclosure](planted-issues.md#2-patterns-designed-into-the-generator)). This analysis shows how an analyst would find and test them; it is not a discovery about real patients. Numbers: [kpi-results.md](kpi-results.md).

## Problem statement
In 2025, 12.9% of kept-or-missed visits were no-shows (1,587 of 12,336), costing about 974 provider hours with late cancels included. The clinic's own reports gave 10.3% and 13.3%, so nobody trusted any number.

## Two problems, two root causes
### Problem 1: reports disagree. 5 whys
1. **Why do reports disagree?** They count no-shows and divide by different things (10.3%, 13.3%, 12.9%).
2. **Why?** Each report filters the raw export its own way: exact spelling vs any spelling, all rows vs some statuses.
3. **Why does spelling matter?** Status is free text in the export: 22 distinct values (counting blank) where 5 are allowed.
4. **Why is it free text?** Data arrives from two systems and an old export, with no picklist, no standard time zone and no duplicate check.
5. **Why was that never caught?** There is no written KPI definition and no data-quality check before reporting.

**Root cause:** no single KPI definition and no data-quality gate between the export and the reports.

### Problem 2: no-shows are high. 5 whys
1. **Why are no-shows high?** 68% of no-shows (1,075 of 1,587) are on bookings made 15+ days ahead, which are only 48% of visits. Rates climb from 4.9% (same/next day) to 21.9% (31+ days).
2. **Why do long-lead bookings miss more?** Plans change and patients forget. The only contact is one text 24 hours before, which is too late to release and refill the slot.
3. **Why does the reminder not help more?** Many patients don't get it. Eligible visits without a reminder miss 23.7% of the time vs 12.3% with one.
4. **Why don't they get it?** Only 54% of eligible online bookings have a reminder, vs 89% by phone. The portal does not ask for text-message consent.
5. **Why does online look worse overall?** Only because of the missing reminder. Within the same reminder group, online, phone and in-person rates are close (about 12% with, 23-26% without).

**Root cause:** the reminder process relies on one 24-hour text, and the online portal does not capture the consent needed to send it.

### What it is not
- **Not the providers.** Dr. Brooks has the highest rate (15.0%) but also the most long-lead bookings (65% booked 15+ days ahead, mostly annual physicals). Marcus Lee, NP is lowest (9.8%) with the fewest (27%). The pattern follows case mix.
- **Not July.** July's reminder flag reads "N" almost everywhere, but July's no-show rate is normal. The flag failed, not the reminders.

## Fishbone (cause and effect)
```
                       PEOPLE                       PROCESS
     Patients forget long-lead visits ─┐   ┌─ Only one reminder, 24 h before
     Staff type names and statuses ────┤   ├─ No confirm/cancel step; no waitlist
                                       │   │
  EFFECT: high no-shows + reports that disagree ◄──────────────────────────────
                                       │   │
     Portal skips text consent ────────┤   ├─ No written KPI definition
     Two systems, two time zones ──────┘   └─ No data-quality check; July flag gap unnoticed
                     TECHNOLOGY                      MEASUREMENT / DATA
```

| Category | Cause | Evidence (synthetic data) |
|---|---|---|
| Process | One 24-hour reminder; no confirm/cancel; no waitlist | 31+ day bookings still miss 18.5% even with a reminder |
| Technology | Portal does not capture text consent | Online reminder coverage 54% vs phone 89% |
| Technology | Two systems export different formats and time zones | 6,852 rows not in the standard format |
| People | Free-text provider and status entry | 1,338 rows with a non-standard provider name; 592 status typos |
| Measurement | No written definition | Three reports, three rates |
| Measurement | No data-quality gate; reminder log not reconciled | July flag failure; 210 duplicates; 119 unreconciled statuses |
| Patient | Long gap between booking and visit | No-shows rise steadily with lead time |

## How the causes were tested
- Split every comparison by a second factor (lead time × reminder, channel × reminder) to separate cause from case mix.
- Checked provider differences against long-lead share before blaming anyone.
- Checked the July anomaly against July's outcomes before trusting the flag.
- Limits: this is observational data. Patients with reminders may differ in other ways. In real work, the reminder change should be piloted and compared (see [simulation](simulation.md#how-to-test-it-for-real)).
