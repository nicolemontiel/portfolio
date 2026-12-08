# Risk register

> **Simulated project plan** for a fictional clinic (portfolio project). Generated from `docs/project-plan.json` by `scripts/build-dashboard.mjs`; do not edit by hand. Only M4 (mock migration 1) was actually executed.

Scale: likelihood and impact are Low / Medium / High. Reviewed weekly; daily during cutover and hypercare.

| ID | Risk | Likelihood | Impact | Owner | Mitigation | Trigger to act | Status |
|---|---|---|---|---|---|---|---|
| R1 | Legacy data problems block go-live | High | High | Implementation specialist | Two mock migrations; 18 SQL checks; exception work list with owners | Any rejected record still open at the go/no-go meeting | Open |
| R2 | Front desk cannot clear the exception list before the final export | Medium | High | Front desk lead | Work list split by owner; daily count reviewed at stand-up; cutoff 2027-01-06 | More than 20 items open on 2027-01-04 | Open |
| R3 | Families share one email, but the new system needs a unique email per patient | High | Medium | Practice manager | Decision DEC-05 escalated; collect a separate email at check-in meanwhile | 3 patients held in mock migration 1 | Escalated |
| R4 | Staff are slow on the new scheduler on go-live day | Medium | High | Implementation specialist | Training week; quick-start guide; go-live day blocked; floor support during hypercare | Training exercises not completed by 2027-01-08 | Open |
| R5 | Patients receive a flood of messages at cutover | Low | High | Implementation specialist | DEC-04: no confirmations for migrated appointments; check V12 blocks it | V12 fails | Mitigated |
| R6 | Cutover overruns and the clinic opens without a working scheduler | Low | High | Implementation specialist | Timed rehearsal (M8); printed schedule for 2027-01-12; rollback plan | Validation not passed by 2027-01-11 06:00 | Open |
| R7 | Bookings made in the legacy system after the final export are lost | Medium | High | Front desk lead | Freeze legacy booking at export time; paper log of any changes; re-enter on go-live day | Any legacy booking after the export timestamp | Open |
| R8 | Retired provider's future appointments are not reassigned | Medium | Medium | Practice manager | Reassign the 5 appointments; call the patients | Still on the work list at the go/no-go meeting | Open |
| R9 | Time-zone conversion shifts appointment times | Low | High | Implementation specialist | Fixed UTC-6 is correct for this window; spot check V13 converts back and compares to the export text | Any appointment after 2027-03-13 (daylight saving) enters scope | Mitigated |
