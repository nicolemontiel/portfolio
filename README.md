# Healthcare QA, implementation and operations portfolio

**Nicole Montiel** · Quality assurance, implementation and business operations

Case studies built on one **fictional** clinic, Maple Ridge Family Clinic, using **synthetic data only**. These are independent portfolio projects. They contain no employer, client or patient information.

| # | Case study | What it shows | Status |
|---|---|---|---|
| 01 | [QA: clinic appointment scheduling](01-qa-clinic-scheduling) | Test strategy, 74 automated checks (API, SQL, 4 browser setups, automated accessibility), defect reports, a go/no-go release decision, CI | Complete |
| 02 | Implementation: moving the clinic to a new scheduling platform | Requirements, data mapping, SQL migration checks, UAT, go-live and training plans | Planned |
| 03 | Operations and data quality: no-shows and scheduling data | Data-quality assessment, KPIs, SQL and Python analysis | Planned |

## Start here
- **5-minute overview:** [01 README](01-qa-clinic-scheduling/README.md)
- **One-page summary:** [01 executive summary](01-qa-clinic-scheduling/EXECUTIVE-SUMMARY.md)
- **Defect reports:** [01 defect reports](01-qa-clinic-scheduling/docs/defect-reports.md)
- **Automated tests in CI:** the [Actions tab](../../actions) runs the full suite on every push

## Honest notes
- The five defects in Project 01 were **planted on purpose** so a reviewer can confirm the tests catch them. One additional browser bug was real and unplanned. Details are in the project's [disclosure](01-qa-clinic-scheduling/docs/seeded-defects.md).
- This work was **built with AI assistance**. [Who did what](01-qa-clinic-scheduling/CONTRIBUTIONS.md) separates Nicole's decisions and hands-on work from AI-generated code and documents.
- Automated accessibility checks are not a full WCAG audit. WebKit runs are Safari's engine on Windows, not a real Mac or iPhone.

## Run it yourself (Windows, macOS or Linux)
Requires Node.js 22 or newer.
```
cd 01-qa-clinic-scheduling
npm ci
npx playwright install
npm run test:all
```
Then open `01-qa-clinic-scheduling/dashboard/index.html`.
