# Planted data problems: disclosure and answer key

**Synthetic data.** Every problem below was planted on purpose by `scripts/generate-legacy.mjs` (seed 20270111) so a reviewer can check that the migration and the validation SQL catch them. Generated file; do not edit by hand.

The migration does **not** read this list. `scripts/validate.mjs` loads the machine-readable copy (`data/ground-truth/planted-issues.json`) only to score detection (query V14) and to look for false alarms (V15).

**128 planted problems** across 21 types.

| Entity | Problem | Expected handling (issue code) | Count |
|---|---|---|---|
| appointment | Orphan appointment: unknown provider ID | `orphan_provider` | 4 |
| appointment | Reason longer than 200 characters | `reason_truncated` | 5 |
| appointment | Appointment outside clinic hours | `outside_clinic_hours` | 4 |
| appointment | Provider name text disagrees with provider ID | `provider_name_mismatch` | 3 |
| appointment | Status code with no match in the new system | `status_unmapped` | 8 |
| appointment | Orphan appointment: unknown patient ID | `orphan_patient` | 6 |
| appointment | Double-booked slot | `slot_conflict` | 4 |
| appointment | Appointment dated before go-live (should not be in a future-appointments export) | `before_cutover` | 5 |
| appointment | Future appointment with a retired provider | `provider_not_loaded` | 5 |
| appointment | Double-booked slot (hidden until provider records are merged) | `slot_conflict` | 2 |
| patient | Phone in a non-standard format (fixable) | `phone_reformatted` | 40 |
| patient | Invalid or missing phone | `phone_invalid` | 5 |
| patient | Invalid email format | `email_invalid` | 7 |
| patient | Date of birth in the future | `dob_out_of_range` | 4 |
| patient | Missing email | `email_missing` | 6 |
| patient | Date of birth is not a real date | `dob_invalid` | 2 |
| patient | Duplicate patient (same person; email differs only by case or spaces) | `duplicate_merged` | 8 |
| patient | Possible duplicate (same name and date of birth, different email) | `possible_duplicate` | 5 |
| patient | Email shared with a different patient (family member) | `email_shared` | 3 |
| provider | Same provider entered twice under different names | `provider_duplicate_merged` | 1 |
| provider | Retired provider still in the export | `provider_inactive` | 1 |

## Not planted, but present on purpose (should be handled without an exception)
- 40 cancelled appointments share a time with a later, valid booking (cancel then rebook). This is not a double-booking.
- 30 of Dr. Reyes's future appointments sit under the duplicate provider record 104. They should load under Dr. Ana Reyes.
- 8 appointments belong to the duplicate patient records. They should load under the surviving patient.
- Appointments that belong to rejected patients are rejected too (`patient_not_loaded`). That is a consequence of a patient problem, not a separate planted problem.
- Reasons contain commas and quotation marks, to test CSV parsing.

## Every planted record

| ID | Entity | Legacy ID | Problem | Detail | Expected issue code |
|---|---|---|---|---|---|
| PI-001 | appointment | 500008 | Orphan appointment: unknown provider ID | PROV_ID 199 not in providers.csv | `orphan_provider` |
| PI-002 | appointment | 500063 | Reason longer than 200 characters | REASON is 297 characters | `reason_truncated` |
| PI-003 | appointment | 500122 | Appointment outside clinic hours | APPT_TIME 12:00 PM | `outside_clinic_hours` |
| PI-004 | appointment | 500165 | Provider name text disagrees with provider ID | PROV_ID 103 but PROV_DISPLAY "Reyes, Ana" | `provider_name_mismatch` |
| PI-005 | appointment | 500178 | Status code with no match in the new system | STATUS_CD "PEND" | `status_unmapped` |
| PI-006 | appointment | 500228 | Provider name text disagrees with provider ID | PROV_ID 103 but PROV_DISPLAY "Reyes, Ana" | `provider_name_mismatch` |
| PI-007 | appointment | 500231 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-008 | appointment | 500279 | Orphan appointment: unknown provider ID | PROV_ID 199 not in providers.csv | `orphan_provider` |
| PI-009 | appointment | 500288 | Orphan appointment: unknown provider ID | PROV_ID 199 not in providers.csv | `orphan_provider` |
| PI-010 | appointment | 500328 | Reason longer than 200 characters | REASON is 295 characters | `reason_truncated` |
| PI-011 | appointment | 500340 | Double-booked slot | Same provider and time as an earlier booking (2027-01-29 11:00 AM) | `slot_conflict` |
| PI-012 | appointment | 500356 | Status code with no match in the new system | STATUS_CD "TEL" | `status_unmapped` |
| PI-013 | appointment | 500381 | Appointment dated before go-live (should not be in a future-appointments export) | APPT_DATE 12/24/2026 | `before_cutover` |
| PI-014 | appointment | 500383 | Appointment dated before go-live (should not be in a future-appointments export) | APPT_DATE 12/24/2026 | `before_cutover` |
| PI-015 | appointment | 500384 | Appointment dated before go-live (should not be in a future-appointments export) | APPT_DATE 12/26/2026 | `before_cutover` |
| PI-016 | appointment | 500388 | Appointment dated before go-live (should not be in a future-appointments export) | APPT_DATE 12/30/2026 | `before_cutover` |
| PI-017 | appointment | 500390 | Appointment dated before go-live (should not be in a future-appointments export) | APPT_DATE 01/05/2027 | `before_cutover` |
| PI-018 | appointment | 500436 | Future appointment with a retired provider | PROV_ID 105 is inactive (ACTIVE = N) | `provider_not_loaded` |
| PI-019 | appointment | 500483 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-020 | appointment | 500570 | Double-booked slot (hidden until provider records are merged) | Same provider and time as an earlier booking (2027-01-20 09:00 AM) | `slot_conflict` |
| PI-021 | appointment | 500589 | Reason longer than 200 characters | REASON is 205 characters | `reason_truncated` |
| PI-022 | appointment | 500784 | Double-booked slot (hidden until provider records are merged) | Same provider and time as an earlier booking (2027-01-27 04:00 PM) | `slot_conflict` |
| PI-023 | appointment | 500788 | Appointment outside clinic hours | APPT_TIME 06:30 PM | `outside_clinic_hours` |
| PI-024 | appointment | 500821 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-025 | appointment | 501030 | Status code with no match in the new system | STATUS_CD "TEL" | `status_unmapped` |
| PI-026 | appointment | 501034 | Appointment outside clinic hours | APPT_TIME 06:30 AM | `outside_clinic_hours` |
| PI-027 | appointment | 501157 | Status code with no match in the new system | STATUS_CD "PEND" | `status_unmapped` |
| PI-028 | appointment | 501271 | Double-booked slot | Same provider and time as an earlier booking (2027-02-11 04:00 PM) | `slot_conflict` |
| PI-029 | appointment | 501444 | Appointment outside clinic hours | APPT_TIME 07:00 AM | `outside_clinic_hours` |
| PI-030 | appointment | 501491 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-031 | appointment | 501545 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-032 | appointment | 501633 | Reason longer than 200 characters | REASON is 235 characters | `reason_truncated` |
| PI-033 | appointment | 501734 | Future appointment with a retired provider | PROV_ID 105 is inactive (ACTIVE = N) | `provider_not_loaded` |
| PI-034 | appointment | 501787 | Status code with no match in the new system | STATUS_CD "PEND" | `status_unmapped` |
| PI-035 | appointment | 501865 | Reason longer than 200 characters | REASON is 265 characters | `reason_truncated` |
| PI-036 | appointment | 502006 | Double-booked slot | Same provider and time as an earlier booking (2027-03-02 01:00 PM) | `slot_conflict` |
| PI-037 | appointment | 502054 | Status code with no match in the new system | STATUS_CD "WL" | `status_unmapped` |
| PI-038 | appointment | 502087 | Status code with no match in the new system | STATUS_CD "WL" | `status_unmapped` |
| PI-039 | appointment | 502091 | Orphan appointment: unknown patient ID | PAT_ID not in patients.csv | `orphan_patient` |
| PI-040 | appointment | 502180 | Future appointment with a retired provider | PROV_ID 105 is inactive (ACTIVE = N) | `provider_not_loaded` |
| PI-041 | appointment | 502266 | Future appointment with a retired provider | PROV_ID 105 is inactive (ACTIVE = N) | `provider_not_loaded` |
| PI-042 | appointment | 502278 | Orphan appointment: unknown provider ID | PROV_ID 199 not in providers.csv | `orphan_provider` |
| PI-043 | appointment | 502353 | Status code with no match in the new system | STATUS_CD "WL" | `status_unmapped` |
| PI-044 | appointment | 502367 | Provider name text disagrees with provider ID | PROV_ID 102 but PROV_DISPLAY "Lee, Jordan" | `provider_name_mismatch` |
| PI-045 | appointment | 502375 | Future appointment with a retired provider | PROV_ID 105 is inactive (ACTIVE = N) | `provider_not_loaded` |
| PI-046 | appointment | 502478 | Double-booked slot | Same provider and time as an earlier booking (2027-03-12 02:00 PM) | `slot_conflict` |
| PI-047 | patient | 10074 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 847 555 0191" | `phone_reformatted` |
| PI-048 | patient | 10077 | Invalid or missing phone | HOME_PHONE "312-555-014" | `phone_invalid` |
| PI-049 | patient | 10080 | Invalid email format | EMAIL "blake.underwood@example" | `email_invalid` |
| PI-050 | patient | 10095 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 630 555 0164" | `phone_reformatted` |
| PI-051 | patient | 10097 | Phone in a non-standard format (fixable) | HOME_PHONE "815 555 0172" | `phone_reformatted` |
| PI-052 | patient | 10102 | Phone in a non-standard format (fixable) | HOME_PHONE "8475550159" | `phone_reformatted` |
| PI-053 | patient | 10144 | Date of birth in the future | DOB 12/19/2033 (likely a typo for 1933) | `dob_out_of_range` |
| PI-054 | patient | 10147 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 815 555 0172" | `phone_reformatted` |
| PI-055 | patient | 10170 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 847 555 0153" | `phone_reformatted` |
| PI-056 | patient | 10175 | Phone in a non-standard format (fixable) | HOME_PHONE "773 555 0101" | `phone_reformatted` |
| PI-057 | patient | 10185 | Date of birth in the future | DOB 03/26/2036 (likely a typo for 1936) | `dob_out_of_range` |
| PI-058 | patient | 10196 | Phone in a non-standard format (fixable) | HOME_PHONE "312 555 0146" | `phone_reformatted` |
| PI-059 | patient | 10206 | Phone in a non-standard format (fixable) | HOME_PHONE "1-773-555-0199" | `phone_reformatted` |
| PI-060 | patient | 10209 | Date of birth in the future | DOB 10/20/2038 (likely a typo for 1938) | `dob_out_of_range` |
| PI-061 | patient | 10237 | Phone in a non-standard format (fixable) | HOME_PHONE "7735550109" | `phone_reformatted` |
| PI-062 | patient | 10240 | Missing email | EMAIL is blank | `email_missing` |
| PI-063 | patient | 10254 | Phone in a non-standard format (fixable) | HOME_PHONE "(630) 555-0138" | `phone_reformatted` |
| PI-064 | patient | 10259 | Date of birth is not a real date | DOB 13/05/1990 | `dob_invalid` |
| PI-065 | patient | 10272 | Phone in a non-standard format (fixable) | HOME_PHONE "8475550147" | `phone_reformatted` |
| PI-066 | patient | 10276 | Phone in a non-standard format (fixable) | HOME_PHONE "708.555.0118" | `phone_reformatted` |
| PI-067 | patient | 10309 | Invalid email format | EMAIL "wren..pereiraexample.com" | `email_invalid` |
| PI-068 | patient | 10327 | Phone in a non-standard format (fixable) | HOME_PHONE "708.555.0105" | `phone_reformatted` |
| PI-069 | patient | 10334 | Phone in a non-standard format (fixable) | HOME_PHONE "7735550101" | `phone_reformatted` |
| PI-070 | patient | 10343 | Phone in a non-standard format (fixable) | HOME_PHONE "(630) 555-0194" | `phone_reformatted` |
| PI-071 | patient | 10359 | Phone in a non-standard format (fixable) | HOME_PHONE "630.555.0118" | `phone_reformatted` |
| PI-072 | patient | 10372 | Invalid or missing phone | HOME_PHONE "N/A" | `phone_invalid` |
| PI-073 | patient | 10379 | Date of birth in the future | DOB 04/19/2037 (likely a typo for 1937) | `dob_out_of_range` |
| PI-074 | patient | 10388 | Phone in a non-standard format (fixable) | HOME_PHONE "708.555.0181" | `phone_reformatted` |
| PI-075 | patient | 10390 | Phone in a non-standard format (fixable) | HOME_PHONE "6305550197" | `phone_reformatted` |
| PI-076 | patient | 10429 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 815 555 0110" | `phone_reformatted` |
| PI-077 | patient | 10432 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 630 555 0182" | `phone_reformatted` |
| PI-078 | patient | 10465 | Phone in a non-standard format (fixable) | HOME_PHONE "(773) 555-0123" | `phone_reformatted` |
| PI-079 | patient | 10535 | Missing email | EMAIL is blank | `email_missing` |
| PI-080 | patient | 10537 | Phone in a non-standard format (fixable) | HOME_PHONE "1-708-555-0153" | `phone_reformatted` |
| PI-081 | patient | 10552 | Phone in a non-standard format (fixable) | HOME_PHONE "847 555 0141" | `phone_reformatted` |
| PI-082 | patient | 10563 | Phone in a non-standard format (fixable) | HOME_PHONE "+1 815 555 0109" | `phone_reformatted` |
| PI-083 | patient | 10585 | Invalid or missing phone | HOME_PHONE "555-0142" | `phone_invalid` |
| PI-084 | patient | 10609 | Phone in a non-standard format (fixable) | HOME_PHONE "630.555.0156" | `phone_reformatted` |
| PI-085 | patient | 10612 | Phone in a non-standard format (fixable) | HOME_PHONE "1-708-555-0185" | `phone_reformatted` |
| PI-086 | patient | 10614 | Phone in a non-standard format (fixable) | HOME_PHONE "847.555.0108" | `phone_reformatted` |
| PI-087 | patient | 10643 | Invalid email format | EMAIL "iris@@example.org" | `email_invalid` |
| PI-088 | patient | 10648 | Missing email | EMAIL is blank | `email_missing` |
| PI-089 | patient | 10652 | Missing email | EMAIL is blank | `email_missing` |
| PI-090 | patient | 10657 | Invalid email format | EMAIL "seth at example.com" | `email_invalid` |
| PI-091 | patient | 10688 | Phone in a non-standard format (fixable) | HOME_PHONE "630.555.0153" | `phone_reformatted` |
| PI-092 | patient | 10694 | Phone in a non-standard format (fixable) | HOME_PHONE "630 555 0105" | `phone_reformatted` |
| PI-093 | patient | 10698 | Invalid or missing phone | HOME_PHONE "" | `phone_invalid` |
| PI-094 | patient | 10714 | Phone in a non-standard format (fixable) | HOME_PHONE "(312) 555-0196" | `phone_reformatted` |
| PI-095 | patient | 10734 | Phone in a non-standard format (fixable) | HOME_PHONE "773.555.0141" | `phone_reformatted` |
| PI-096 | patient | 10757 | Phone in a non-standard format (fixable) | HOME_PHONE "1-312-555-0150" | `phone_reformatted` |
| PI-097 | patient | 10772 | Date of birth is not a real date | DOB 02/30/1988 | `dob_invalid` |
| PI-098 | patient | 10776 | Invalid or missing phone | HOME_PHONE "31255501422" | `phone_invalid` |
| PI-099 | patient | 10787 | Phone in a non-standard format (fixable) | HOME_PHONE "708.555.0117" | `phone_reformatted` |
| PI-100 | patient | 10791 | Phone in a non-standard format (fixable) | HOME_PHONE "815.555.0103" | `phone_reformatted` |
| PI-101 | patient | 10797 | Phone in a non-standard format (fixable) | HOME_PHONE "847 555 0122" | `phone_reformatted` |
| PI-102 | patient | 10835 | Phone in a non-standard format (fixable) | HOME_PHONE "708 555 0191" | `phone_reformatted` |
| PI-103 | patient | 10842 | Invalid email format | EMAIL "@example.com" | `email_invalid` |
| PI-104 | patient | 10853 | Phone in a non-standard format (fixable) | HOME_PHONE "815 555 0116" | `phone_reformatted` |
| PI-105 | patient | 10859 | Missing email | EMAIL is blank | `email_missing` |
| PI-106 | patient | 10862 | Invalid email format | EMAIL "iris mbeki@example.net" | `email_invalid` |
| PI-107 | patient | 10878 | Invalid email format | EMAIL "avery.farrow@" | `email_invalid` |
| PI-108 | patient | 10902 | Phone in a non-standard format (fixable) | HOME_PHONE "1-630-555-0141" | `phone_reformatted` |
| PI-109 | patient | 10915 | Missing email | EMAIL is blank | `email_missing` |
| PI-110 | patient | 10939 | Phone in a non-standard format (fixable) | HOME_PHONE "7735550112" | `phone_reformatted` |
| PI-111 | patient | 19007 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10446; EMAIL "FARAH.IWASAKI@EXAMPLE.NET" | `duplicate_merged` |
| PI-112 | patient | 19014 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10899; EMAIL " esme.underwood@example.org" | `duplicate_merged` |
| PI-113 | patient | 19017 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10661; EMAIL "dmitri.ashford@example.net " | `duplicate_merged` |
| PI-114 | patient | 19023 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10246; EMAIL "Dana.rasmussen@example.org" | `duplicate_merged` |
| PI-115 | patient | 19028 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10560; EMAIL "RHEA.PEREIRA@example.com" | `duplicate_merged` |
| PI-116 | patient | 19036 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10604; EMAIL "  Aaron.jansen@example.org" | `duplicate_merged` |
| PI-117 | patient | 19043 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10729; EMAIL "esme.yilmaz@EXAMPLE.ORG" | `duplicate_merged` |
| PI-118 | patient | 19051 | Duplicate patient (same person; email differs only by case or spaces) | Duplicate of 10680; EMAIL "URIEL.HOLLOWAY@EXAMPLE.NET " | `duplicate_merged` |
| PI-119 | patient | 19059 | Possible duplicate (same name and date of birth, different email) | Same name and DOB as 10181 | `possible_duplicate` |
| PI-120 | patient | 19065 | Possible duplicate (same name and date of birth, different email) | Same name and DOB as 10624 | `possible_duplicate` |
| PI-121 | patient | 19068 | Possible duplicate (same name and date of birth, different email) | Same name and DOB as 10100 | `possible_duplicate` |
| PI-122 | patient | 19072 | Possible duplicate (same name and date of birth, different email) | Same name and DOB as 10104 | `possible_duplicate` |
| PI-123 | patient | 19080 | Possible duplicate (same name and date of birth, different email) | Same name and DOB as 10302 | `possible_duplicate` |
| PI-124 | patient | 19089 | Email shared with a different patient (family member) | Shares EMAIL with 10848 | `email_shared` |
| PI-125 | patient | 19093 | Email shared with a different patient (family member) | Shares EMAIL with 10617 | `email_shared` |
| PI-126 | patient | 19101 | Email shared with a different patient (family member) | Shares EMAIL with 10082 | `email_shared` |
| PI-127 | provider | 104 | Same provider entered twice under different names | "Dr. Ana Reyes" (104) is the same person as "REYES, ANA MD" (101) | `provider_duplicate_merged` |
| PI-128 | provider | 105 | Retired provider still in the export | ACTIVE = N | `provider_inactive` |
