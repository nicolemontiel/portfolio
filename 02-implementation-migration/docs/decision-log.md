# Decision log

> **Simulated project plan** for a fictional clinic (portfolio project). Generated from `docs/project-plan.json` by `scripts/build-dashboard.mjs`; do not edit by hand. Only M4 (mock migration 1) was actually executed.

Decisions are recorded so nobody re-argues them later. Each one names who decided (a role at the fictional clinic).

| ID | Decision | By | Date | Status |
|---|---|---|---|---|
| DEC-01 | Migrate only appointments on or after go-live. Visit history stays in the read-only legacy system for 7 years. | Practice manager | 2026-11-13 | Agreed |
| DEC-02 | Merge duplicate patients automatically only when email (ignoring case and spaces), last name and date of birth all match. Same name and date of birth with a different email is flagged for a person to review, never merged automatically. | Practice manager | 2026-11-20 | Agreed |
| DEC-03 | Waitlist (WL), phone hold (TEL) and pending (PEND) entries are not migrated. The front desk keeps them on the waitlist sheet; the vendor is asked about a waitlist feature. | Practice manager | 2026-11-20 | Agreed |
| DEC-04 | No confirmation messages for migrated appointments. 24-hour reminders only. | Practice manager | 2026-11-24 | Agreed |
| DEC-05 | How to register family members who share one email. Options: (a) collect a separate email for each person; (b) vendor change request to allow shared emails for dependents | Practice manager | 2026-12-11 | Open |
| DEC-06 | Reasons longer than 200 characters are shortened to 197 characters plus "...". The full text stays in the exception log. | Front desk lead | 2026-11-24 | Agreed |
| DEC-07 | Block go-live day (Monday 2027-01-11) for cutover and training. First patient appointments on the new system: Tuesday 2027-01-12. | Practice manager | 2026-11-13 | Agreed |
| DEC-08 | Provider record 104 "Dr. Ana Reyes" is a duplicate of 101 "REYES, ANA MD". Merge into one provider. | Practice manager | 2026-11-27 | Agreed |
| DEC-09 | Store patient emails trimmed and in lower case, so the new system's duplicate check works on migrated records. | Implementation specialist | 2026-12-04 | Agreed |
