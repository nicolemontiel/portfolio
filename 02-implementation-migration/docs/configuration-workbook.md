# Configuration workbook

What the new scheduler is set up with, and where each value lives. Values the migration reads are in `migration/config/`. Fictional clinic.

## Clinic settings (`migration/config/settings.json`)
| Setting | Value | Agreed by | Note |
|---|---|---|---|
| Time zone | US Central, UTC−6 in winter | Practice manager | Migration window ends before daylight saving (2027-03-14) |
| Go-live cutover | 2027-01-11 08:00 | Practice manager | Go-live day blocked for patients (DEC-07) |
| Mock export date | 2026-12-04 | Implementation specialist | Mock migration 1 |
| Slot template | Mon–Fri; starts at 9, 10, 11, 1, 2, 3, 4; one hour | Practice manager | Lunch 12–1 has no slots |
| Slot window | 2027-01-12 to 2027-03-12 | Practice manager | First 2 months; the new system creates later slots itself |
| Reason limit | 200 characters | New system (fixed) | DEC-06 |
| Earliest DOB | 1900-01-01 | New system (fixed) | |
| Online cancellation | More than 24 hours ahead | New system (fixed) | From Project 01 requirements |

## Providers (`migration/config/provider-crosswalk.csv`)
| Legacy ID | Legacy name | New name | Specialty | Note |
|---|---|---|---|---|
| 101 | REYES, ANA MD | Dr. Ana Reyes | Family Medicine | |
| 104 | Dr. Ana Reyes | Dr. Ana Reyes | Family Medicine | Duplicate of 101, merged (DEC-08) |
| 102 | Okafor, Sam MD | Dr. Sam Okafor | Pediatrics | |
| 103 | Lee, Jordan NP | Jordan Lee, NP | Family Medicine | |
| 105 | Patel, Priya MD (retired) | not set up | | Inactive; 5 future appointments to reassign |

## Status codes (`migration/config/status-map.csv`)
| Legacy | Meaning | New status |
|---|---|---|
| SCH | Scheduled | booked |
| CNF | Confirmed | booked |
| CAN | Cancelled | cancelled |
| CXL | Cancelled (old code) | cancelled |
| WL, TEL, PEND | Waitlist, phone hold, pending | **not migrated** (DEC-03) |

## Notifications
| Type | Setting | Note |
|---|---|---|
| Confirmation | On for new bookings; **off for migrated appointments** | DEC-04 |
| 24-hour reminder | On | Created for every migrated booked appointment |

**Sign-off:** the practice manager signs this workbook before mock migration 2. Changes after sign-off go through the decision log.
