# QA, implementation and data-quality portfolio

**Nicole Montiel** · Quality assurance, implementation and business operations for software products

Three case studies covering the full software delivery cycle: **test it** (QA automation), **launch it** (implementation and data migration) and **improve it** (operations and data quality). Skills: Playwright, TypeScript, SQL, API testing, Python/pandas, Excel, GitHub Actions, UAT, requirements and go-live planning.

The example scenario is one **fictional** clinic, Maple Ridge Family Clinic, using **synthetic data only**. These are independent portfolio projects. They contain no employer, client or patient information.

| # | Case study | What it shows | Status |
|---|---|---|---|
| 01 | [QA: clinic appointment scheduling](01-qa-clinic-scheduling) | Test strategy, 74 automated checks (API, SQL, 4 browser setups, automated accessibility), defect reports, a go/no-go release decision, CI | Complete |
| 02 | [Implementation: moving the clinic to a new scheduler](02-implementation-migration) | Data mapping, a legacy-data migration with 18 SQL validation checks, exception work list, UAT, training, go-live and hypercare plans | Complete |
| 03 | [Operations and data quality: no-shows](03-operations-data-quality) | Data-quality assessment, cleaning rules, KPI definitions, SQL and pandas analysis (cross-checked), root cause, Excel version, labeled simulation | Complete |

## Start here
- **5-minute overview:** [01 README](01-qa-clinic-scheduling/README.md)
- **One-page summary:** [01 executive summary](01-qa-clinic-scheduling/EXECUTIVE-SUMMARY.md)
- **Defect reports:** [01 defect reports](01-qa-clinic-scheduling/docs/defect-reports.md)
- **02 overview:** [migration README](02-implementation-migration/README.md) · **03 overview:** [data-quality README](03-operations-data-quality/README.md)
- **Automated runs in CI:** the [Actions tab](../../actions) re-runs all three projects on every push

## Honest notes
- The defects and data problems in every project were **planted on purpose** (01's five defects; 02's and 03's data problems are listed in each project's planted-issues file) so a reviewer can confirm the checks catch them. One browser bug in 01 was real and unplanned. Because the same builder planted the problems and wrote the checks, catching all of them shows method, not real-world results.
- This work was **built with AI assistance**. Each project's CONTRIBUTIONS.md separates Nicole's decisions and hands-on work from AI-generated code and documents.
- Automated accessibility checks are not a full WCAG audit. WebKit runs are Safari's engine on Windows, not a real Mac or iPhone.

## Run it yourself (Windows, macOS or Linux)
01 and 02 need Node.js 24; 03 needs Python 3.12. Each project's README has its exact steps. Project 01:
```
cd 01-qa-clinic-scheduling
npm ci
npx playwright install
npm run test:all
```
Then open `01-qa-clinic-scheduling/dashboard/index.html`.
