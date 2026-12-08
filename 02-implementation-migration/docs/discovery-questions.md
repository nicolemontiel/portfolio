# Discovery questions

Asked in kickoff and discovery (milestone M1). Fictional clinic; answers are role-played and short. **(→ DEC-xx)** marks a question whose answer became a recorded decision.

## Scope and goals
| # | Question | Who | Answer (simulated) |
|---|---|---|---|
| Q1 | Why change systems now? What hurts most today? | Practice manager | No online booking; phone queue at 8 AM; double-bookings |
| Q2 | What has to be true on day one for this to count as a success? | Practice manager | Every future appointment is on the new schedule; no patient is turned away for missing data |
| Q3 | How much history do you need in the new system? | Practice manager | Future appointments only; history stays read-only in legacy **(→ DEC-01)** |
| Q4 | Is there a date we cannot miss? | Practice manager | Legacy contract renewal; go-live in the second week of January |

## Data
| # | Question | Who | Answer (simulated) |
|---|---|---|---|
| Q5 | Who enters patient data today, and what is required at entry? | Front desk lead | Front desk; only name and DOB are required, so email and phone are often missing |
| Q6 | Do family members share one email? | Front desk lead | Yes, often parent and child **(→ DEC-05, open)** |
| Q7 | Do you know of duplicate patient records? How are they made? | Front desk lead | Yes, when patients re-register with different capitalization or a new email **(→ DEC-02)** |
| Q8 | List every appointment status code and what it means. | Front desk lead | SCH, CNF, CAN, CXL (old cancel code), WL waitlist, TEL phone hold, PEND pending **(→ DEC-03)** |
| Q9 | Are any providers listed twice or no longer here? | Practice manager | Dr. Reyes has two records; Dr. Patel retired in December **(→ DEC-08)** |
| Q10 | What is the longest "reason for visit" staff type? Who reads it? | Front desk lead | Sometimes a paragraph; providers read it before the visit **(→ DEC-06)** |
| Q11 | Can the legacy system export a CSV? Who runs it, and how long does it take? | Legacy vendor | Yes, nightly or on request, about 10 minutes |

## Workflow and people
| # | Question | Who | Answer (simulated) |
|---|---|---|---|
| Q12 | Walk me through booking a sick visit by phone, step by step. | Front desk | See workflow-current-vs-future.md |
| Q13 | What happens today when a patient cancels? | Front desk | Slot is freed by hand; sometimes forgotten |
| Q14 | Who will be on the floor at go-live? Who can make decisions that day? | Practice manager | Front desk lead (floor), practice manager (decisions) |
| Q15 | Are any messages sent to patients automatically today? | Front desk lead | Reminder calls by hand the day before **(→ DEC-04)** |
| Q16 | Can the clinic block go-live day? | Practice manager | Yes, Monday 2027-01-11 **(→ DEC-07)** |
| Q17 | How do staff learn new tools best? | Front desk lead | Short hands-on session plus a one-page guide at the desk |
