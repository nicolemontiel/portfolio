# 2-minute demo script

Have open before you start: the dashboard, `docs/data-quality-assessment.md`, and a terminal in this folder.
Practise with a timer. Say it in your own words; don't read it.

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Dashboard top banner | "This is a portfolio project on a fictional clinic with synthetic data. I planted the data problems and designed the patterns on purpose, so you can check my method against a known answer. I built it with Claude Code as a pair programmer." |
| 0:15–0:40 | "Why the clinic's reports disagreed" | "The clinic had two reports: 10.3% and 13.3%. Neither was wrong arithmetic. One missed misspelled no-shows, the other divided by the wrong base. I wrote one definition and cleaned the data first: 12.9%." |
| 0:40–1:00 | Data quality table + planted problems | "I profiled every field on five dimensions. All 12 planted problems were found. The interesting one: July's reminder flag said 'no' almost everywhere, but July's no-shows didn't rise. So the flag broke, not the reminders. I set it to Unknown instead of trusting it." |
| 1:00–1:25 | Lead time and reminder charts, then channel table | "No-shows climb with lead time. Without a reminder they double. Online looked worst, but split by reminder, the channels match. The real cause is the portal not asking for text consent." |
| 1:25–1:45 | Recommendations + simulation panel | "So: one definition, a data check, consent in the portal, and a pilot of earlier reminders for long-lead visits. The simulation, clearly labeled, suggests about 12.9 to 10.1 percent, but the key input is an assumption. That's why I'd pilot first." |
| 1:45–2:00 | Terminal: `python scripts/run_all.py` | "One command rebuilds everything. SQL and pandas compute every KPI separately, and all 285 values match." |

**If they ask "what did you do yourself?":** answer from CONTRIBUTIONS.md with specifics, such as "I found the duplicate re-imports with my own SQL query and wrote the late-cancel-by-channel KPI." Only name things you actually did.
