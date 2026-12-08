# Operations and data-quality case study: clinic no-shows

**Independent portfolio project by Nicole Montiel.** Fictional clinic, synthetic data. Not a client or employer engagement.

![Operations dashboard](docs/dashboard.png)

## In 60 seconds
| | |
|---|---|
| **Problem** | Maple Ridge Family Clinic (fictional) feels its no-show rate is high, and its reports disagree (10.3% vs 13.3%). What is the real rate, why is it high, and what should change? |
| **What I did** | Profiled one year of scheduling data (14,848 rows) across completeness, validity, uniqueness, consistency and timeliness. Wrote 12 cleaning rules with reasons. Defined the KPIs in writing. Answered them in SQL and again in pandas, and checked that both match. Found root causes (5 whys, fishbone), mapped current vs future process, recommended changes, and estimated their effect with a labeled simulation. |
| **Tools** | Python (pandas), SQL (SQLite), Excel (openpyxl workbook with live formulas; Power Query steps written, not run), HTML dashboard |
| **Found** | All 12 planted data problems detected (0 missed rows, 0 false alarms). The agreed no-show rate is **12.9%**. No-shows climb from 4.9% (booked same/next day) to 21.9% (31+ days ahead). Eligible visits without a reminder miss 23.7% vs 12.3% with one. Online bookings get a reminder only 54% of the time (phone: 89%), because the portal doesn't ask for text consent. |
| **Recommendation** | One written KPI definition and a data check before reporting. Ask for text consent in the portal. Pilot 7-day and 48-hour reminders with a confirm/cancel link for bookings made 15+ days ahead, plus a waitlist. **Simulation on synthetic data:** about 12.9% → 10.1% (range 9.3% to 10.9%). |

> **Disclosure:** the 12 data problems were **planted on purpose**, and the no-show patterns (lead time, reminders, portal consent) were **designed into the data generator**. So the findings show the method, not a discovery about real patients. See [docs/planted-issues.md](docs/planted-issues.md). Every number on the dashboard and in the generated docs comes from the results files; none is typed in by hand.

## Where to look (in order)
0. [One-page executive summary](EXECUTIVE-SUMMARY.md) (for non-technical readers)
1. [Dashboard](dashboard/index.html): data quality before/after, KPIs, drivers, recommendations, simulation
2. [Data-quality assessment](docs/data-quality-assessment.md): every check, before and after · [Cleaning rules](docs/cleaning-rules.md) · [Data dictionary](docs/data-dictionary.md)
3. [KPI definitions](docs/kpi-definitions.md) · [KPI results](docs/kpi-results.md) · SQL: [`sql/`](sql)
4. [Root-cause analysis](docs/root-cause-analysis.md) · [Process map](docs/process-map.md) · [Recommendations](docs/recommendations.md)
5. [Simulation on synthetic data](docs/simulation.md): assumptions, ranges, sensitivity
6. Excel: [`excel/maple_ridge_no_shows.xlsx`](excel/maple_ridge_no_shows.xlsx) · [Power Query steps](docs/excel-power-query-steps.md)
7. Code: [generator](scripts/generate_data.py) · [checks and rules](scripts/dq.py) · [cleaning](scripts/clean_data.py) · [pandas + cross-check](scripts/analysis_pandas.py)
8. [2-minute demo script](DEMO-SCRIPT.md) · [Interview questions](INTERVIEW-QUESTIONS.md) · [Who did what](CONTRIBUTIONS.md)

## Run it (Windows)
Needs [Python 3.12+](https://www.python.org/downloads/). In PowerShell, from this folder:
```powershell
python -m pip install -r requirements.txt
python scripts/run_all.py          # rebuilds everything from scratch (about 20 seconds)
start dashboard\index.html
```
Other commands:
```powershell
python -m sqlite3 data/clean/clinic.db           # explore the database yourself (SQL shell)
python scripts/run_sql.py                         # re-run the KPI queries -> results/kpis.json
python scripts/analysis_pandas.py                 # pandas version + SQL-vs-pandas cross-check
node scripts/screenshot.mjs                       # optional: dashboard screenshot (uses Playwright from Project 01)
```
`run_all.py` is deterministic (fixed seeds): two runs give byte-identical files. It writes a fingerprint of every output to `results/run_manifest.json`, and stops if any output contains an absolute file path.

## What's in the data
One synthetic year (2025): 5 providers, 5 appointment types, 3 booking channels, 14,638 real appointments plus 210 duplicate rows. Planted problems: blank values, exact and re-imported duplicates, provider-name variants, end-before-start and outside-hours times, status typos, three timestamp formats (local, UTC, US), a reminder flag that failed for July, and statuses never updated after the visit.

## Limits (honest)
- Synthetic data with designed-in patterns. Real no-show drivers are messier (transport, cost, health, weather).
- Detection of 12 of 12 planted problems is expected, because the same builder planted them and wrote the checks.
- The analysis is observational. The recommended reminder change should be piloted and measured, not assumed.
- The simulation's main input (how much extra reminders help) is an assumption with a wide range.
- Power Query steps are written but were not run in Excel. The workbook's formulas were recalculated once in Excel on a copy and matched the Python values (25 of 25).
- The dashboard is a static HTML page, not a BI tool.

## Skills shown
Data profiling · data-quality dimensions · cleaning rules with rationale · KPI definition (numerator, denominator, exclusions) · SQL (CTEs, window functions, recursive date tables) · pandas · reconciling two calculations · root-cause analysis (5 whys, fishbone, confounding checks) · process mapping · recommendation and pilot design · Monte Carlo simulation with stated assumptions · Excel · dashboard design

## How this was built
Built with AI assistance (Claude Code). See [CONTRIBUTIONS.md](CONTRIBUTIONS.md) for exactly what I did and what the AI did.
