# 2-minute demo script

Have open before you start: the QA dashboard, `docs/defect-reports.md`, and a terminal in this folder.
Practise with a timer. Say it in your own words; don't read it.

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Dashboard top banner | "This is an independent portfolio project: a fictional clinic's scheduler, synthetic data. I planted five defects on purpose so you can check my tests actually catch them, and I built it with Claude Code as a pair programmer." |
| 0:15–0:40 | Release recommendation panel | "I wrote the exit criteria before testing. The release candidate failed three of them, so my call was no-go. After fixes, 74 of 74 passed, but I still said UAT only, because the manual checks weren't done." |
| 0:40–1:05 | Defects table → D1 report | "The worst one: cancelling an appointment never put the time back on the schedule. The API said 'cancelled', but a SQL check showed the slot still closed. That's why I test the data, not just the response." |
| 1:05–1:25 | Coverage table | "Every requirement traces to tests. I used boundary values at every limit, like reason length 199, 200 and 201, or cancelling 23.9 versus 24.1 hours ahead." |
| 1:25–1:45 | Browser table, F-01 row | "One bug was real, not planted: in WebKit the date filter didn't refresh. I separated it from a timing problem in my own test by reading the trace." |
| 1:45–2:00 | Terminal: `npx playwright test --project=api` | "It all runs with one command, locally or in GitHub Actions on every push." |

**If they ask "what did you do yourself?":** answer from CONTRIBUTIONS.md with specifics, such as "I wrote the first-name boundary tests and the empty-reason SQL check, and I ran the exploratory session." Only name things you actually did.
