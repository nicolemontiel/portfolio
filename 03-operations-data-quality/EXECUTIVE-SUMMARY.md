# Executive summary: no-shows and scheduling data quality

**Independent portfolio project by Nicole Montiel.** Fictional clinic (Maple Ridge Family Clinic), synthetic data, built with AI assistance (see CONTRIBUTIONS.md).

## The question
The clinic feels it loses too many visits to no-shows, but its reports disagree (10.3% vs 13.3%). What is the real number, why is it high, and what should change?

## The answer
**The no-show rate is 12.9%** (1,587 missed visits in 2025), using one written definition on cleaned data. With late cancellations, that is about **974 provider hours** a year.

| Finding | What it means |
|---|---|
| Reports disagreed because the data was messy and nobody had written down one definition | 22 different status values where 5 are allowed, duplicate rows, three time formats. Each report filtered differently. |
| No-shows rise with how far ahead the visit is booked: 4.9% same/next day, 21.9% at 31+ days | Two-thirds of no-shows are on visits booked 15+ days ahead. |
| Eligible visits without a reminder miss twice as often (23.7% vs 12.3%) | The reminder works, but many patients don't get it. |
| Only 54% of online bookings get a reminder (phone: 89%) | The online portal doesn't ask for text-message consent. Online isn't the problem; the missing reminder is. |
| Provider differences come from case mix | Providers with more annual physicals (booked far ahead) have higher rates. |

## What to do
1. Adopt one no-show definition and run a data check before every report (low effort).
2. Ask for text consent in the online portal (low effort).
3. Use picklists for provider and status, and reconcile statuses at end of day (medium).
4. **Pilot** two extra reminders (7 days and 48 hours, with a confirm/cancel link) for visits booked 15+ days ahead, with a waitlist for released times (medium).

**Simulation on synthetic data:** changes 2 and 4 together might lower the rate to about 10.1% (range 9.3% to 10.9%) and recover about 248 visits a year. That rests on assumptions, mainly how much extra reminders help. The pilot is how to find out.

## Honest notes
- The data problems were **planted on purpose**, and the patterns above were **designed into the synthetic data**. The project shows the method, not a real discovery.
- All 12 planted problems were detected. That is expected, because the same builder planted them and wrote the checks.
- No real clinic, patients, savings or results are involved.
