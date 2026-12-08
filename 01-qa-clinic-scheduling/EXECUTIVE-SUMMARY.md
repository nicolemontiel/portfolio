# Executive summary: scheduling release candidate, QA assessment

**Independent portfolio project by Nicole Montiel.** Fictional clinic (Maple Ridge Family Clinic), synthetic data, built with AI assistance (see CONTRIBUTIONS.md).

## The question
Is the clinic's new online scheduler safe to release to patients? It handles patient sign-up, booking, online cancellation, and appointment reminders.

## The answer
**Not yet.** The release candidate failed 3 of its 4 automated release criteria. Two problems would cause real harm:

| Problem | Business impact |
|---|---|
| Every online cancellation permanently removes that time from the schedule | Lost appointment capacity that grows every day; front desk sees fewer openings than exist |
| The same email can create two patient records if the capitalization differs | Split patient history, duplicate reminders, cleanup work for staff |
| One form field is invisible to screen readers | Some patients can't book on their own; accessibility compliance risk |

After the fixes, all 74 automated checks passed. The scheduler is **ready for staff acceptance testing**, not for patients yet. Three manual checks remain: an exploratory session, a screen-reader pass, and front-desk acceptance testing.

## How it was tested
- 9 business rules written down first, each with tests that try both correct and incorrect use.
- 74 automated checks across the system's rules, its stored data (verified with SQL), four browsers including a phone-sized screen, and automated accessibility scans.
- Release criteria were set before testing, so the go/no-go call is not a judgment made after seeing the results.

## Honest notes
- The three problems above and two smaller ones (five in total) were **planted on purpose** so a reviewer can confirm the tests find them. One additional browser bug was real and unplanned.
- Automated accessibility scans catch only some issues. They are not a full WCAG compliance audit.
- Safari was tested with Playwright's WebKit engine on Windows, not on a real Mac or iPhone.

## What to do next (if this were real)
1. Fix and verify (done in the corrected build).
2. Run the three manual checks, then get front-desk sign-off.
3. After launch, run the SQL duplicate check on existing patient records.
