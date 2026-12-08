# Recommendations

Fictional clinic, synthetic data. Ordered by effort and certainty. Impact estimates are a [simulation on synthetic data](simulation.md), not results.

| # | Recommendation | Fixes | Effort | Owner (suggested) | How we'd know it worked |
|---|---|---|---|---|---|
| 1 | **Adopt one no-show definition** (No-shows ÷ Completed + No-shows) and publish it with the monthly report | Reports disagree | Low | Practice manager | One number in every report; reviewed monthly |
| 2 | **Add data checks before reporting** (`scripts/dq.py` style): duplicates, statuses, formats, reminder-rate by month | Bad data reaching reports | Low | Data/operations analyst | Check report attached to each monthly KPI pack; zero unexplained flags |
| 3 | **Ask for text consent in the online portal** | Half of online bookings get no reminder | Low (portal setting) | Practice manager + portal vendor | Online reminder coverage rises from 54% toward phone's 89% |
| 4 | **Picklists for provider and status; end-of-day status reconciliation; one export in local time** | Typos, name variants, stale statuses, time-zone mix | Medium | Front-desk lead + EHR admin | Variant and typo counts fall to zero in the monthly check |
| 5 | **Reconcile the reminder log with the vendor monthly** | Silent flag failures like July | Low | Analyst | Monthly coverage within normal range, or an alert |
| 6 | **Pilot extra reminders for bookings made 15+ days ahead**: text at 7 days and 48 hours with a confirm/cancel link; offer released times to a waitlist | Highest no-show group | Medium | Practice manager; pilot with one provider | Pilot vs other providers over 8-12 weeks: no-show rate, late cancels, waitlist fills, opt-outs |

## Expected impact (simulation on synthetic data)
With changes 3 and 6, the simulation estimates the no-show rate moves from 12.9% to about 10.1% (90% range 9.3% to 10.9%), recovering about 248 visits a year (range 173 to 332). The biggest unknown is how much the extra reminders really help; the pilot exists to measure that. The generator assumed reminders help, so this estimate is circular by design. See [simulation.md](simulation.md).

## Not recommended (and why)
- **Overbooking:** it can work, but it needs a trusted no-show rate first and risks long waits. Revisit after the pilot.
- **No-show fees:** a policy and patient-relations decision, not a data one; no evidence here about fees.
- **Provider-level targets:** differences are case mix, not provider behaviour.
