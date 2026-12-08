# Learning sessions: data case study (mentor-led)

**How this works:** you do the work; Claude acts as a senior operations/data analyst mentor. Start a session by telling Claude: **"start data session 1"**. Claude gives one task at a time, waits for your result, gives hints only when you ask or are stuck, then grades what you did and explains mistakes.
Results go in a private competency record. Only things you **did and got graded on** count as demonstrated. Reading doesn't count.

When you finish sessions 2 and 3, commit your own query files under your name. That commit is your proof.

| Session | Time | You will | Demonstrates |
|---|---|---|---|
| 1. Run it and read it | ~60 min | Run the pipeline; read the dashboard; explain in your own words why the reports said 10.3% and 13.3% and the real rate is 12.9% | Running a data pipeline, reading KPIs, explaining definitions |
| 2. Find a data problem with SQL | ~75 min | Query the raw table yourself and find one data-quality problem (Claude won't say which); count it; say which dimension it is and how you'd handle it | SQL, data profiling, data-quality dimensions |
| 3. Write your own KPI query | ~75 min | Write a new KPI query from a written definition (late-cancel rate by booking channel); check your number against pandas | SQL aggregation, KPI definitions, reconciliation |
| 4. Present the recommendation | ~45 min | Give the 2-minute demo; present the recommendation to "the practice manager" (Claude); defend the simulation and its limits | Communication, root-cause reasoning, honest uncertainty |

## Before session 1: concepts to skim (10 min, not graded)
- **Data-quality dimensions:** completeness (is it there?), validity (is it allowed?), uniqueness (is it once?), consistency (is it the same everywhere?), timeliness (is it up to date?).
- **Numerator and denominator:** every rate is "how many of what". Change the "of what" and the rate changes.
- **Fix, label or delete:** fix when sure, label when not, delete only true duplicates.
- **Confounding:** a third factor (here: reminders) can make one group (online) look worse.
- **Simulation vs result:** a simulation applies assumptions; it does not measure anything.

## Commands you'll use (PowerShell, in this folder)
```powershell
python scripts/run_all.py                      # rebuild everything (about 20 s)
start dashboard\index.html                      # open the dashboard
python -m sqlite3 data/clean/clinic.db          # SQL shell; tables: appointments (clean), appointments_raw (raw text)
python scripts/run_sql.py                       # re-run every query in sql/ -> results/kpis.json
python scripts/analysis_pandas.py               # pandas numbers + SQL-vs-pandas check
```
In the SQL shell, end each statement with `;`. Type `.quit` to leave.
