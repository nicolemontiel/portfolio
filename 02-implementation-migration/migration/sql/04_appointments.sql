-- Step 4: APPOINTMENTS. Field and reference rules (APT-01..08, 10..12), then conflict rules (APT-09, APT-14).

-- One working view with everything the rules need.
CREATE TEMP VIEW apt AS
SELECT a.*,
       px.disposition AS patient_disposition, px.target_id AS target_patient_id,
       vx.disposition AS provider_disposition, vx.target_id AS target_provider_id, vx.survivor_legacy_id AS provider_survivor,
       m.new_status,
       sp.match_last_name
FROM stg_appointments a
LEFT JOIN patient_xref px ON px.legacy_id = a.legacy_patient_id
LEFT JOIN provider_xref vx ON vx.legacy_id = a.legacy_provider_id
LEFT JOIN stg_providers sp ON sp.legacy_id = a.legacy_provider_id
LEFT JOIN cfg_status_map m ON m.legacy_status = a.status_cd;

-- APT-08: date or time cannot be read
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-08', 'datetime_invalid', 'rejected', 'Date or time is not readable', date_raw || ' ' || time_raw
FROM apt WHERE local_start IS NULL;

-- APT-06: before go-live. A future-appointments export should not contain these.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-06', 'before_cutover', 'rejected', 'Appointment is before the go-live cutover', date_raw || ' ' || time_raw
FROM apt WHERE local_start < (SELECT value FROM cfg WHERE key = 'cutover_local');

-- APT-07: not on the clinic's slot template (weekday, configured hour, on the hour, inside the migration window)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-07', 'outside_clinic_hours', 'rejected',
       'Time is outside clinic hours or not on the slot template (Mon-Fri, 9-12 and 1-5, on the hour)', date_raw || ' ' || time_raw
FROM apt
WHERE local_start >= (SELECT value FROM cfg WHERE key = 'cutover_local')
  AND (CAST(substr(time_24h, 1, 2) AS INTEGER) NOT IN (SELECT value FROM json_each((SELECT value FROM cfg WHERE key = 'slot_hours_json')))
       OR substr(time_24h, 4, 2) <> '00'
       OR CAST(strftime('%w', appt_date) AS INTEGER) NOT IN (SELECT value FROM json_each((SELECT value FROM cfg WHERE key = 'slot_weekdays_json')))
       OR appt_date < (SELECT value FROM cfg WHERE key = 'slot_window_start')
       OR appt_date > (SELECT value FROM cfg WHERE key = 'slot_window_end'));

-- APT-01: patient ID does not exist in the patient export (orphan)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-01', 'orphan_patient', 'rejected', 'Patient ID ' || legacy_patient_id || ' is not in the patient export', CAST(legacy_patient_id AS TEXT)
FROM apt WHERE patient_disposition IS NULL;

-- APT-02: patient exists but was rejected, so the appointment waits with it (consequence, not a separate problem)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-02', 'patient_not_loaded', 'rejected', 'Patient ' || legacy_patient_id || ' was rejected; appointment held with it', CAST(legacy_patient_id AS TEXT)
FROM apt WHERE patient_disposition = 'rejected';

-- APT-03: provider ID does not exist in the provider export (orphan)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-03', 'orphan_provider', 'rejected', 'Provider ID ' || legacy_provider_id || ' is not in the provider export', CAST(legacy_provider_id AS TEXT)
FROM apt WHERE provider_disposition IS NULL;

-- APT-04: provider exists but is not set up in the new system (inactive or unmapped)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-04', 'provider_not_loaded', 'rejected', 'Provider ' || legacy_provider_id || ' is not set up in the new system; needs reassignment', CAST(legacy_provider_id AS TEXT)
FROM apt WHERE provider_disposition = 'rejected';

-- APT-05: status code has no mapping to the new system (new system knows only booked / cancelled)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-05', 'status_unmapped', 'rejected', 'Status code ' || status_cd || ' has no mapping', status_cd
FROM apt WHERE new_status IS NULL;

-- APT-10: reason longer than the new system allows: cut to 200 characters (ending in "..."); full text kept here
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-10', 'reason_truncated', 'corrected',
       'Reason was ' || length(reason) || ' characters; shortened to ' || (SELECT value FROM cfg WHERE key = 'reason_max_chars') || '. Full text kept in original_value', reason
FROM apt WHERE length(reason) > CAST((SELECT value FROM cfg WHERE key = 'reason_max_chars') AS INTEGER);

-- APT-11: reason missing: the new system requires one
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-11', 'reason_missing', 'corrected', 'Reason was blank; loaded as "Not recorded in legacy system"', reason
FROM apt WHERE coalesce(reason, '') = '';

-- APT-12: the provider name typed on the appointment disagrees with its provider ID. Loaded by ID, flagged for review.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-12', 'provider_name_mismatch', 'flagged',
       'Provider ID ' || legacy_provider_id || ' but the name on the appointment is "' || prov_display || '"; loaded by ID, confirm with the scheduler', prov_display
FROM apt WHERE provider_disposition IN ('loaded', 'merged') AND instr(lower(prov_display), match_last_name) = 0;

-- Candidates: appointments that passed every rule above, matched to a slot in the template.
CREATE TEMP TABLE apt_candidates AS
SELECT a.legacy_id, a.target_patient_id, a.target_provider_id, a.new_status, t.slot_id, t.starts_at
FROM apt a
LEFT JOIN slot_template t ON t.target_provider_id = a.target_provider_id AND t.local_start = a.local_start
WHERE a.legacy_id NOT IN (SELECT legacy_id FROM exceptions WHERE entity = 'appointment' AND disposition = 'rejected');

-- APT-13: safety net: no matching slot (should never fire if APT-06/07 are right)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-13', 'no_matching_slot', 'rejected', 'No slot in the template for this provider and time', NULL
FROM apt_candidates WHERE slot_id IS NULL;
DELETE FROM apt_candidates WHERE slot_id IS NULL;

-- APT-09: two booked appointments for the same provider at the same time. The earliest legacy ID keeps the slot.
-- Runs after provider merging, so it also finds double-bookings split across the duplicate provider records.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-09', 'slot_conflict', 'rejected',
       'Slot already booked by legacy appointment ' || first_id || '; reschedule this patient', starts_at
FROM (SELECT legacy_id, starts_at,
             row_number() OVER (PARTITION BY slot_id ORDER BY legacy_id) AS n,
             min(legacy_id) OVER (PARTITION BY slot_id) AS first_id
      FROM apt_candidates WHERE new_status = 'booked')
WHERE n > 1;
DELETE FROM apt_candidates WHERE legacy_id IN (SELECT legacy_id FROM exceptions WHERE rule_id = 'APT-09');

-- APT-14: the same patient booked twice at the same time (with different providers)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'appointment', legacy_id, 'APT-14', 'patient_double_booked', 'rejected', 'Patient already has a booked appointment at this time', starts_at
FROM (SELECT legacy_id, starts_at, row_number() OVER (PARTITION BY target_patient_id, starts_at ORDER BY legacy_id) AS n
      FROM apt_candidates WHERE new_status = 'booked')
WHERE n > 1;
DELETE FROM apt_candidates WHERE legacy_id IN (SELECT legacy_id FROM exceptions WHERE rule_id = 'APT-14');

-- Cross-reference: legacy appointment -> appointment in the new system
CREATE TABLE appt_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER);
INSERT INTO appt_xref (legacy_id, disposition, target_id)
SELECT a.legacy_id,
       CASE WHEN c.legacy_id IS NULL THEN 'rejected' ELSE 'loaded' END,
       CASE WHEN c.legacy_id IS NULL THEN NULL ELSE row_number() OVER (PARTITION BY c.legacy_id IS NULL ORDER BY a.legacy_id) END
FROM stg_appointments a LEFT JOIN apt_candidates c ON c.legacy_id = a.legacy_id;
