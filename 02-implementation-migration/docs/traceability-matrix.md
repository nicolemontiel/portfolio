# Requirements traceability matrix

Each requirement → how it is built → how it is checked → status. "Pass" means the check passed in the latest run (`results/validation.json`). UAT scenarios are **not yet executed**.

| Req. | Built in | Automated check | UAT / other proof | Status |
|---|---|---|---|---|
| BR-01 | 04_appointments.sql, 05_load_target.sql | V01, V15 | U1, U2 | Automated: pass. UAT: not executed |
| BR-02 | all rule files, `*_xref` | V01, V15 | Work list review | Automated: pass. Work list: open |
| BR-03 | 05_load_target.sql (reminders only) | V12 | U7 | Automated: pass. UAT: not executed |
| BR-04 | training-guide.md, go-live-checklist.md | none | U1–U8, training | Not executed |
| BR-05 | 03_patients.sql PAT-07, PAT-09 | V03, V04, V14 | U4 | Automated: pass. UAT: not executed |
| FR-01 | 02_providers.sql | V02, V05, V06, V13 | U3 | Automated: pass |
| FR-02 | 03_patients.sql PAT-01..06, PAT-10 | V07 | U4 | Automated: pass |
| FR-03 | 03_patients.sql PAT-07..09 | V03, V04, V14 | U4 | Automated: pass |
| FR-04 | 02_providers.sql (template), 05_load_target.sql | V08, V10, V11 | U2, U5 | Automated: pass |
| FR-05 | 04_appointments.sql APT-05, status-map.csv | V09 (trusts the map; see validation-approach.md) | U6 | Automated: pass. Map sign-off: pending |
| FR-06 | 04_appointments.sql APT-06, -07, -09, -14 | V08, V10 | U5 | Automated: pass |
| FR-07 | exceptions table, validate.mjs work list | V15, V16, V17 | Work list review | Automated: pass |
| FR-08 | 05_load_target.sql | V12 | U7 | Automated: pass |
| FR-09 | 04_appointments.sql APT-10 | V07, V13 | U8 | Automated: pass |
| NFR-01 | run-all.mjs, seeded generator | `npm run determinism` | none | Pass (two identical runs) |
| NFR-03 | `*_xref` tables | V13 | none | Pass |
| NFR-05 | go-live-checklist.md rollback | none | Rollback rehearsal (M8) | Not executed |
