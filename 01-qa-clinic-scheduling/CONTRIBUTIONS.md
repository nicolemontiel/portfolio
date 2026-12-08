# Who did what

This project was built with AI assistance (Claude Code, Anthropic). This log keeps that honest. Update it as you do the exercises.

## Nicole's background that shaped it (real experience, not from this project)
- Manual QA on healthcare software at work: test plans with checkbox steps, pass/fail against acceptance criteria, defect flags, production test runs.
- Healthcare operations: 4 years at a clinic-services company (scheduling, records, client onboarding).
- Prior Playwright use at work (AI-assisted scripts) and REST API use (Azure DevOps API).

## Done by Claude (AI), 2026-12-08
- Chose the scenario and the five planted defects; wrote the demo app.
- Wrote the requirements, test strategy, all 56 test cases, the dashboard generator and the CI workflow.
- Ran the suites (74 tests × 2 builds) and debugged 3 failures in the first run: 2 test bugs (a timing race, a slot-time mismatch) and 1 app bug in WebKit (F-01).
- Wrote the defect reports from captured output, the release assessment, the UAT plan and the exploratory charter.

## Done by Claude (AI), 2026-12-08 (afternoon), after Nicole's quality-review brief
- Quality audit against the original requirements (docs/quality-audit.md), fresh-clone setup test, history-wide secret scan.
- Fixed verified gaps: reproducible D1 steps, stronger keyboard-only test, traceability matrix, phone layout, accessibility/WebKit wording, CI action versions.
- Added the executive summary, demo script, interview questions and mentor-led learning sessions.

## Decisions made by Nicole
- Portfolio direction: three connected healthcare case studies; ChatGPT-reviewed brief (2026-12-08).
- Approved the private GitHub repo on her personal account (2026-12-08).

## Done by Nicole
| Date | What | Evidence |
|---|---|---|
| | Reviewed the project and approved the approach | |
| | Session 1: ran the suite, reproduced D1 by hand | |
| | Session 2: wrote boundary + SQL tests and committed them | her git commit |
| | Session 3: investigated a hidden failure, wrote a defect report | |
| | Ran the 60-minute exploratory session | session notes in docs/exploratory-charter.md |
| | Completed the NVDA screen-reader pass | |
| | Passed the mock interview walkthrough | |

## How to describe it truthfully in an interview
Say: "I designed and ran this as a portfolio project using Claude Code as a pair programmer. I directed the test approach, ran the suites, reviewed every defect, and here's what I changed myself..." Then name the exercises you completed.
Don't say you wrote all the code alone, or that this was a real clinic or client.
