# Learning sessions: implementation case study (mentor-led)

**How this works:** you do the work; Claude acts as a senior implementation mentor. Start a session by telling Claude: **"start implementation session 1"**. Claude gives one task at a time, waits for your result, gives hints only when you ask or are stuck, then grades what you did and explains mistakes.
Only things you **did and got graded on** count as demonstrated. Reading doesn't count.

When you finish session 3, commit your query under your name. That commit is your proof.

| Session | Time | You will | Demonstrates |
|---|---|---|---|
| 1. Run the migration | ~60 min | Run `npm run all` yourself; read the console and the dashboard; explain the reconciliation for patients in your own words; open `.data\target.db` in DB Browser for SQLite | Running a migration, reading results, reconciliation |
| 2. Reproduce one exception | ~75 min | Pick one exception (Claude suggests the Reyes double-booking). Find it in the legacy CSV, follow it through staging with your own SQL, and explain why it was rejected. | SQL joins, tracing data, root cause |
| 3. Write a validation query | ~90 min | Write a new check (V19), for example "no provider has more than 7 booked appointments in one day" (the template maximum), or another rule you choose with Claude. Give it a header, run it, make it fail on purpose, then commit it. | SQL, data-quality thinking, git |
| 4. Explain go/no-go | ~45 min | Run a mock go/no-go meeting: Claude plays the practice manager. Present readiness, defend "no-go", and agree next steps. Then answer 6 interview questions. | Communication, judgment, interview readiness |

## Before session 1: concepts to skim (10 min, not graded)
- **Staging:** a holding area where data is cleaned before it touches the real system.
- **Reconciliation:** every source row is accounted for: loaded, merged or rejected.
- **Orphan:** a record that points at something that doesn't exist.
- **Mock migration:** a full rehearsal on real-shaped data before the real cutover.
- **Rollback:** the plan to go back to the old system if go-live fails.

## Commands you'll use (PowerShell, in this folder)
```powershell
npm run all                          # everything from scratch (about 2 seconds)
npm run validate                     # only the SQL checks
Get-Content results\exception-worklist.csv | Select-Object -First 10
Select-String -Path data\legacy\appointments.csv -Pattern "500204"   # find one legacy row
```
In DB Browser for SQLite: open `.data\target.db`, then run `ATTACH '.data/staging.db' AS stg;` so you can see both the new system and the staging tables.
