# Success criteria

Written before mock migration 1. Fictional clinic. "Measured by" says where the number comes from.

## Migration (go-live gate)
| # | Criterion | Target | Measured by | Mock migration 1 result |
|---|---|---|---|---|
| S1 | Row counts reconcile for every entity | 100% | V01 | Met |
| S2 | Data-integrity checks pass | V02–V15 all pass | validation.json | Met |
| S3 | Planted problems caught; no false alarms (synthetic data only) | All caught; 0 false alarms | V16, V17 | Met (128 of 128; 0) |
| S4 | Every rejected or flagged record fixed or has a workaround | 0 open | exception-worklist.csv | **Not met**: 137 open (fixing them is role-played work not done) |
| S5 | UAT signed off | U1–U8 | uat-plan.md | Not executed |
| S6 | Rollback rehearsed | Under 1 hour | M8 | Not executed |

## After go-live (measured at project close, M12): not measured, simulated targets
| # | Criterion | Target |
|---|---|---|
| S7 | Missing or wrong migrated appointments reported by staff or patients | 0 Critical; under 5 total |
| S8 | Double-bookings in the first 2 weeks | 0 |
| S9 | Front desk handles routine bookings without help | By day 5 |
| S10 | Share of bookings made online | Baseline set in week 2 (no target invented before data exists) |
