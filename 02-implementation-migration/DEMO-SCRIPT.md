# 2-minute demo script

Have open before you start: the dashboard, `docs/data-mapping.md`, and a terminal in this folder.
Practise with a timer. Say it in your own words; don't read it.

| Time | Show | Say |
|---|---|---|
| 0:00–0:15 | Dashboard top banner | "This is a portfolio project: a fictional clinic moving from an old system to the scheduler I tested in Project 01. The data is synthetic, and I planted 128 problems in it so you can check what my migration catches. I built it with Claude Code as a pair programmer." |
| 0:15–0:40 | Go-live readiness | "I wrote the go-live criteria first. The data checks pass, but 137 records still need the front desk, and UAT and training haven't happened. So my call is no-go for cutover, ready for the next trial run." |
| 0:40–1:00 | Reconciliation table | "Every legacy row ends up in exactly one bucket: loaded, merged or rejected with a reason. If these don't add up, nothing ships." |
| 1:00–1:25 | Exceptions chart → `slot_conflict` | "My favourite catch: two double-bookings only show up after you merge Dr. Reyes's duplicate provider record. Check before the merge and you miss them." |
| 1:25–1:45 | Validation table, naive column | "A check that never fails proves nothing. So I also load the data with no cleaning. 11 checks fail there, which shows they really find problems." |
| 1:45–2:00 | Terminal: `npm run all` | "One command rebuilds everything from scratch in about two seconds, and it's deterministic: same input, same output, byte for byte." |

**If they ask "what did you do yourself?":** answer from CONTRIBUTIONS.md, for example: "I reproduced the Reyes double-booking with my own SQL and wrote check V19." Only name things you actually did.
