# Learning sessions: QA case study (mentor-led)

**How this works:** you do the work; Claude acts as a senior QA mentor. Start a session by telling Claude: **"start QA session 1"**. Claude gives one task at a time, waits for your result, gives hints only when you ask or are stuck, then grades what you did and explains mistakes.
Results go in a private competency record. Only things you **did and got graded on** count as demonstrated. Reading doesn't count.

When you finish a session, commit your own work under your name (session 2 shows you how). That commit is your proof.

| Session | Time | You will | Demonstrates |
|---|---|---|---|
| 1. Run and reproduce | ~75 min | Run the suite; read the dashboard; reproduce D1 by hand in the browser and with PowerShell | Test execution, manual testing, reading results |
| 2. Write tests | ~90 min | Write first-name boundary tests (0/1/50/51) and an SQL check; commit them | Playwright, boundary-value analysis, SQL, git |
| 3. Investigate a failure | ~60 min | Claude quietly breaks something; you find it from the failing test, trace and database, then write a full defect report | Debugging, root-cause analysis, defect reporting |
| 4. Explore and judge risk | ~90 min | Run the 60-min exploratory charter; rate the severity and priority of what you find; defend your ratings | Exploratory testing, severity/business risk |
| 5. Explain the release | ~45 min | Give the 2-minute demo; answer 8 interview questions; explain the go/no-go call | Communication, interview readiness |

## Before session 1: concepts to skim (10 min, not graded)
- **Test pyramid:** many fast API tests, few slow UI tests.
- **Positive / negative / boundary:** valid works; invalid is rejected; test right at each limit (199/200/201).
- **Severity vs priority:** harm vs urgency.
- **Seeded vs fixed build:** the same tests run on both, so failures prove detection and passes prove the fixes.

## Commands you'll use (PowerShell, in this folder)
```powershell
npm run test:all                         # both builds + dashboard (about 3 min)
npx playwright test --project=api        # API + SQL tests only
npx playwright test -g "TC-API-17"       # one test by name
npm run report                           # Playwright report: traces and screenshots
npm start                                # the app, at http://localhost:3000 (seeded build)
$env:SEEDED_DEFECTS="0"; npm start       # corrected build (afterwards: Remove-Item Env:SEEDED_DEFECTS)
```
