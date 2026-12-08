-- Step 1: STAGE. Parse the legacy text into typed, normalized columns.
-- Nothing is dropped or judged here. Every source row gets exactly one staged row,
-- so the row-count reconciliation (V01) can prove nothing was lost.
-- Legacy formats: dates MM/DD/YYYY, times "hh:mm AM", phones in mixed formats.

-- Providers: join the configuration crosswalk (legacy ID -> agreed provider name in the new system).
CREATE TABLE stg_providers AS
SELECT r.src_line,
       CAST(r.prov_id AS INTEGER)            AS legacy_id,
       trim(r.prov_name)                     AS legacy_name,
       trim(r.specialty)                     AS legacy_specialty,
       upper(trim(r.active))                 AS active,
       x.new_provider_name,
       x.new_specialty,
       lower(x.match_last_name)              AS match_last_name
FROM raw_providers r
LEFT JOIN cfg_provider_crosswalk x ON CAST(x.legacy_prov_id AS INTEGER) = CAST(r.prov_id AS INTEGER);

-- Patients
CREATE TABLE stg_patients AS
WITH p AS (
  SELECT src_line,
         CAST(pat_id AS INTEGER)                                   AS legacy_id,
         trim(first_name)                                          AS first_name,
         trim(last_name)                                           AS last_name,
         dob                                                       AS dob_raw,
         CASE WHEN dob GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9][0-9][0-9]'
              THEN substr(dob, 7, 4) || '-' || substr(dob, 1, 2) || '-' || substr(dob, 4, 2) END AS dob_candidate,
         email                                                     AS email_raw,
         lower(trim(email))                                        AS email_norm,
         home_phone                                                AS phone_raw,
         -- keep only the digits (SQLite has no regex replace, so strip the separators we know about)
         replace(replace(replace(replace(replace(replace(trim(home_phone), ' ', ''), '-', ''), '(', ''), ')', ''), '.', ''), '+', '') AS phone_stripped,
         created                                                   AS created_raw
  FROM raw_patients
)
SELECT p.*,
       -- date() normalizes impossible dates (02/30 becomes 03/02), so a real date must survive the round trip unchanged
       CASE WHEN date(dob_candidate) = dob_candidate THEN dob_candidate END AS dob_iso,
       -- an 11-digit number that starts with 1 is a US number with the country code
       CASE WHEN length(phone_stripped) = 11 AND substr(phone_stripped, 1, 1) = '1' THEN substr(phone_stripped, 2)
            ELSE phone_stripped END                                AS phone_digits,
       CASE WHEN created_raw GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9][0-9][0-9]'
            THEN substr(created_raw, 7, 4) || '-' || substr(created_raw, 1, 2) || '-' || substr(created_raw, 4, 2) || 'T12:00:00.000Z' END AS created_iso
FROM p;

-- Appointments
CREATE TABLE stg_appointments AS
WITH a AS (
  SELECT src_line,
         CAST(appt_id AS INTEGER)  AS legacy_id,
         CAST(pat_id AS INTEGER)   AS legacy_patient_id,
         CAST(prov_id AS INTEGER)  AS legacy_provider_id,
         trim(prov_display)        AS prov_display,
         CASE WHEN appt_date GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9][0-9][0-9]'
              THEN substr(appt_date, 7, 4) || '-' || substr(appt_date, 1, 2) || '-' || substr(appt_date, 4, 2) END AS date_candidate,
         -- "02:00 PM" -> "14:00"
         CASE WHEN appt_time GLOB '[0-1][0-9]:[0-5][0-9] [AP]M' AND CAST(substr(appt_time, 1, 2) AS INTEGER) BETWEEN 1 AND 12
              THEN printf('%02d:%s', CAST(substr(appt_time, 1, 2) AS INTEGER) % 12 + CASE WHEN substr(appt_time, 7, 2) = 'PM' THEN 12 ELSE 0 END,
                          substr(appt_time, 4, 2)) END AS time_24h,
         upper(trim(status_cd))    AS status_cd,
         trim(reason)              AS reason,
         appt_date                 AS date_raw,
         appt_time                 AS time_raw,
         created_dt                AS created_raw
  FROM raw_appointments
), b AS (
  SELECT a.*, CASE WHEN date(date_candidate) = date_candidate THEN date_candidate END AS appt_date FROM a
)
SELECT b.*,
       CASE WHEN appt_date IS NOT NULL AND time_24h IS NOT NULL THEN appt_date || ' ' || time_24h END AS local_start,
       -- stored the way Project 01 stores times: UTC ISO-8601 with milliseconds and Z
       CASE WHEN appt_date IS NOT NULL AND time_24h IS NOT NULL
            THEN strftime('%Y-%m-%dT%H:%M:%S.000Z', appt_date || ' ' || time_24h,
                          '+' || (SELECT value FROM cfg WHERE key = 'utc_offset_hours') || ' hours') END AS starts_at_utc,
       CASE WHEN created_raw GLOB '[0-9][0-9]/[0-9][0-9]/[0-9][0-9][0-9][0-9]'
            THEN substr(created_raw, 7, 4) || '-' || substr(created_raw, 1, 2) || '-' || substr(created_raw, 4, 2) || 'T12:00:00.000Z' END AS created_iso
FROM b;

-- Exceptions: one row per problem found. disposition says what happened to the record:
--   rejected  = not loaded; goes on the front-desk work list
--   merged    = folded into another record (duplicate)
--   corrected = loaded after an automatic, logged fix
--   flagged   = loaded as-is, but a person must review it
CREATE TABLE exceptions (
  id             INTEGER PRIMARY KEY,
  entity         TEXT NOT NULL CHECK (entity IN ('provider', 'patient', 'appointment')),
  legacy_id      INTEGER NOT NULL,
  rule_id        TEXT NOT NULL,
  issue          TEXT NOT NULL,
  disposition    TEXT NOT NULL CHECK (disposition IN ('rejected', 'merged', 'corrected', 'flagged')),
  detail         TEXT NOT NULL,
  original_value TEXT
);
