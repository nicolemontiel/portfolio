# Implementation case study: moving a clinic to a new scheduler

**Independent portfolio project by Nicole Montiel.** Fictional clinic, synthetic data. Not a client or employer engagement, and not a real go-live.

![Migration dashboard](docs/dashboard.png)

## In 60 seconds
| | |
|---|---|
| **Problem** | Maple Ridge Family Clinic (fictional) is moving its patients, providers and future appointments from a legacy practice-management system into the new scheduler tested in [Project 01](../01-qa-clinic-scheduling). The legacy export is messy. Can the data move without losing or corrupting anything? |
| **My role** | Implementation specialist: discovery, requirements, data mapping, migration, SQL validation, UAT, training, go-live and hypercare planning. |
| **What I did** | Mapped every legacy field to Project 01's schema, unchanged, with a transform rule and a validation rule. Built a scripted migration (CSV → staging → target, all SQL). Wrote 18 validation queries. Ran mock migration 1 and judged readiness against go-live criteria written in advance. |
| **Tools** | SQL (SQLite), Node.js (built-in `node:sqlite`, no other packages), CSV, HTML dashboard, Playwright (screenshot only) |
| **Result** | 1,469 legacy records → 1,331 loaded, 9 merged duplicates, 129 held back with a logged reason. Row counts reconcile. All 17 pass/fail checks pass. **All 128 planted data problems caught, 0 false alarms.** |
| **Recommendation** | **No-go for cutover today.** The migration logic is ready for UAT and mock migration 2. 137 records still need front-desk follow-up, one decision is open, and UAT, training and the rollback rehearsal haven't been done. |

> **Disclosure:** all 128 data problems were **planted on purpose** by a seeded generator, so a reviewer can check what the migration catches. They're listed in [docs/planted-issues.md](docs/planted-issues.md). The migration never reads that list. The **implementation tracker** (milestones, risks, decisions) is a **simulated project plan**. Only mock migration 1 was actually run.

## Where to look (in order)
0. [One-page executive summary](EXECUTIVE-SUMMARY.md)
1. [Dashboard](dashboard/index.html): readiness, reconciliation, detection, exceptions, validation, tracker
2. [Data mapping spec](docs/data-mapping.md): every field, transform and rule
3. SQL: [migration steps](migration/sql) · [validation queries](sql/validation) · [how validation is proven](docs/validation-approach.md)
4. [Exception work list](results/exception-worklist.csv): every held record, with an owner and a next step
5. Planning: [discovery questions](docs/discovery-questions.md) · [requirements](docs/requirements.md) · [stakeholder map](docs/stakeholder-map.md) · [current vs future workflow](docs/workflow-current-vs-future.md) · [configuration workbook](docs/configuration-workbook.md) · [traceability matrix](docs/traceability-matrix.md)
6. Delivery: [milestone plan](docs/milestone-plan.md) · [risk register](docs/risk-register.md) · [decision log](docs/decision-log.md) · [UAT plan](docs/uat-plan.md) · [training guide](docs/training-guide.md) · [communication plan](docs/communication-plan.md) · [go-live checklist and rollback](docs/go-live-checklist.md) · [hypercare plan](docs/hypercare-plan.md) · [success criteria](docs/success-criteria.md)
7. [2-minute demo script](DEMO-SCRIPT.md) · [Interview questions](INTERVIEW-QUESTIONS.md)

## Run it (Windows)
Needs [Node.js 24+](https://nodejs.org) (it has SQLite built in). No `npm install` needed. In PowerShell, from this folder:
```powershell
npm run all              # generate data, migrate (2 runs), validate, build the dashboard (about 2 seconds)
start dashboard\index.html
```
Other commands:
```powershell
npm run determinism      # runs everything twice and proves every output file is byte-identical
npm run validate         # re-run only the 18 SQL checks (after npm run all)
npm run screenshot       # optional: needs Playwright installed in ..\01-qa-clinic-scheduling
```
The databases are written to `.data\` (git-ignored). Open `.data\target.db` in any SQLite tool, such as DB Browser for SQLite, and run the files in `sql\validation\`. To run them by hand, attach the staging database first: `ATTACH '.data/staging.db' AS stg;`. V16 and V17 also need the answer key, which `validate.mjs` loads for you.

## How the numbers are checked
- **Reconciliation (V01):** legacy rows (counted straight from the CSV) = staged = loaded + merged + rejected, and loaded = rows in the new system.
- **Naive control run:** the same export is also loaded with no cleaning rules. 11 of the 17 checks fail on it. That shows the checks really find problems, and aren't passing because they can't fail.
- **Break test:** breaking one rule at a time made the matching check fail, with one disclosed blind spot. See [validation-approach.md](docs/validation-approach.md).

## Limits (honest)
- The data problems and the rules that catch them were designed together (with AI). 128 of 128 shows the rules are consistent. It doesn't prove they'd catch every problem in a real export. That's why the plan has a second mock migration and UAT.
- Check V09 trusts the status-code map. A wrong map is caught only by the answer key here; in real life it needs a human sign-off.
- One fixed UTC offset is valid only because the window ends before daylight saving starts.
- UAT, training, the rollback rehearsal and the work-list clean-up are **plans, not results**.
- Stakeholders, dates, decisions and risks are role-played.

## Skills shown
Discovery and requirements (business, functional, non-functional) · stakeholder management · data mapping · ETL with SQL · data validation and reconciliation · data-quality rules · exception handling · configuration · traceability · UAT planning · training and communication plans · go-live, rollback and hypercare planning · risk and decision management

## How this was built
Built with AI assistance (Claude Code). See [CONTRIBUTIONS.md](CONTRIBUTIONS.md) for what Nicole did and what the AI did.
