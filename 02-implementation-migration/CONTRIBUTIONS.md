# Who did what

This project was built with AI assistance (Claude Code, Anthropic). This log keeps that honest. Update it as you do the learning sessions.

## Nicole's background that shaped it (real experience, not from this project)
- Healthcare operations: 4 years at a clinic-services company (scheduling, records, client onboarding).
- Client implementation and onboarding work as a project manager.
- Project 01 in this repository (QA of the scheduler that this project migrates into).

## Done by Claude (AI), 2026-12-08
- Chose the scenario details, the 128 planted data problems and the generator that creates them.
- Wrote the migration (staging, rules and load SQL), the 18 validation queries, the runner, the naive control run and the dashboard.
- Ran the migration and validation, checked determinism with two full runs, and broke rules one at a time to test the checks (results in docs/validation-approach.md).
- Wrote all implementation documents. The stakeholders, dates, risks and decisions in them are role-played.

## Decisions made by Nicole
- Portfolio direction: three connected healthcare case studies, with Project 02 centered on a data migration validated with SQL.
- The deliverable list for this project (brief, 2026-12-08).

## Done by Nicole
| Date | What | Evidence |
|---|---|---|
| | Reviewed the project and approved the approach | |
| | Session 1: ran the migration and explained the reconciliation | |
| | Session 2: reproduced and explained one exception with her own SQL | |
| | Session 3: wrote her own validation query and committed it | her git commit |
| | Session 4: explained the go/no-go call in a mock meeting | |
| | Passed the mock interview walkthrough | |

## How to describe it truthfully in an interview
Say: "I designed this as a portfolio project using Claude Code as a pair programmer. I directed the approach, ran the migration, checked the results, and here's what I did myself..." Then name the sessions you completed.
Don't say you wrote all the code alone, that this was a real clinic, or that it went live.
