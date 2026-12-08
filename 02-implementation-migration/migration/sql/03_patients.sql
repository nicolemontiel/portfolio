-- Step 3: PATIENTS. Field rules first (PAT-01..06, PAT-10), then duplicate rules (PAT-07..09).

-- PAT-01: email missing (the new system requires an email for every patient)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-01', 'email_missing', 'rejected', 'Email is blank; the new system requires one', email_raw
FROM stg_patients WHERE coalesce(email_norm, '') = '';

-- PAT-02: email not in a valid format (same pattern the new system's registration form uses)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-02', 'email_invalid', 'rejected', 'Email is not a valid address', email_raw
FROM stg_patients WHERE coalesce(email_norm, '') <> '' AND NOT (email_norm REGEXP '^[^\s@]+@[^\s@]+\.[^\s@]+$');

-- PAT-03: phone does not have exactly 10 digits after removing separators and a leading country code 1
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-03', 'phone_invalid', 'rejected', 'Phone does not have 10 digits', phone_raw
FROM stg_patients WHERE NOT (length(phone_digits) = 10 AND phone_digits NOT GLOB '*[^0-9]*');

-- PAT-04: valid phone in a non-standard format: loaded as 10 digits, change logged
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-04', 'phone_reformatted', 'corrected', 'Phone reformatted to 10 digits: ' || phone_digits, phone_raw
FROM stg_patients
WHERE length(phone_digits) = 10 AND phone_digits NOT GLOB '*[^0-9]*'
  AND phone_raw NOT GLOB '[0-9][0-9][0-9]-[0-9][0-9][0-9]-[0-9][0-9][0-9][0-9]';

-- PAT-05: date of birth is not a real date
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-05', 'dob_invalid', 'rejected', 'Date of birth is not a real date', dob_raw
FROM stg_patients WHERE dob_iso IS NULL;

-- PAT-06: date of birth after the export date or before 1900-01-01
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-06', 'dob_out_of_range', 'rejected', 'Date of birth is in the future or before 1900', dob_raw
FROM stg_patients
WHERE dob_iso > (SELECT value FROM cfg WHERE key = 'legacy_export_date')
   OR dob_iso < (SELECT value FROM cfg WHERE key = 'dob_min');

-- PAT-10: first or last name missing or longer than 50 characters (new system limit)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', legacy_id, 'PAT-10', 'name_invalid', 'rejected', 'First and last name must each be 1-50 characters', first_name || ' ' || last_name
FROM stg_patients WHERE length(first_name) NOT BETWEEN 1 AND 50 OR length(last_name) NOT BETWEEN 1 AND 50;

-- Duplicate rules run only on records that passed the field rules.
CREATE TEMP TABLE pat_valid AS
SELECT * FROM stg_patients
WHERE legacy_id NOT IN (SELECT legacy_id FROM exceptions WHERE entity = 'patient' AND disposition = 'rejected');
-- The earliest valid record for each normalized email is the "anchor".
CREATE TEMP TABLE pat_email_anchor AS SELECT email_norm, min(legacy_id) AS anchor_id FROM pat_valid GROUP BY email_norm;

-- PAT-07: same email (ignoring case and spaces) + same last name + same date of birth = same person. Merge into the anchor.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', v.legacy_id, 'PAT-07', 'duplicate_merged', 'merged',
       'Same person as patient ' || a.legacy_id || ' (email matches ignoring case and spaces; same last name and date of birth); merged into it', v.email_raw
FROM pat_valid v
JOIN pat_email_anchor e ON e.email_norm = v.email_norm AND e.anchor_id <> v.legacy_id
JOIN pat_valid a ON a.legacy_id = e.anchor_id
WHERE a.dob_iso = v.dob_iso AND lower(a.last_name) = lower(v.last_name);

-- PAT-08: same email as an earlier record but a different person (for example a parent and child).
-- The new system needs a unique email per patient, so the later record waits for the front desk.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', v.legacy_id, 'PAT-08', 'email_shared', 'rejected',
       'Email already belongs to patient ' || a.legacy_id || ' (different person); new system needs a unique email', v.email_raw
FROM pat_valid v
JOIN pat_email_anchor e ON e.email_norm = v.email_norm AND e.anchor_id <> v.legacy_id
JOIN pat_valid a ON a.legacy_id = e.anchor_id
WHERE NOT (a.dob_iso = v.dob_iso AND lower(a.last_name) = lower(v.last_name));

-- PAT-09: same first name + last name + date of birth as an earlier record, but a different email.
-- Could be the same person. Not safe to merge automatically: load it and flag it for review.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'patient', v.legacy_id, 'PAT-09', 'possible_duplicate', 'flagged',
       'Same name and date of birth as patient ' || min(o.legacy_id) || ' but a different email; review before go-live', v.email_raw
FROM pat_valid v
JOIN pat_valid o ON lower(o.first_name) = lower(v.first_name) AND lower(o.last_name) = lower(v.last_name)
                AND o.dob_iso = v.dob_iso AND o.legacy_id < v.legacy_id AND o.email_norm <> v.email_norm
WHERE v.legacy_id NOT IN (SELECT legacy_id FROM exceptions WHERE entity = 'patient' AND disposition IN ('merged', 'rejected'))
  AND o.legacy_id NOT IN (SELECT legacy_id FROM exceptions WHERE entity = 'patient' AND disposition IN ('merged', 'rejected'))
GROUP BY v.legacy_id;

-- Cross-reference: legacy patient -> patient in the new system
CREATE TABLE patient_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER, survivor_legacy_id INTEGER);
INSERT INTO patient_xref (legacy_id, disposition)
SELECT legacy_id,
       CASE WHEN EXISTS (SELECT 1 FROM exceptions e WHERE e.entity = 'patient' AND e.legacy_id = p.legacy_id AND e.disposition = 'rejected') THEN 'rejected'
            WHEN EXISTS (SELECT 1 FROM exceptions e WHERE e.entity = 'patient' AND e.legacy_id = p.legacy_id AND e.disposition = 'merged') THEN 'merged'
            ELSE 'loaded' END
FROM stg_patients p;
UPDATE patient_xref SET target_id = (
  SELECT n FROM (SELECT legacy_id, row_number() OVER (ORDER BY legacy_id) AS n FROM patient_xref WHERE disposition = 'loaded') r
  WHERE r.legacy_id = patient_xref.legacy_id)
WHERE disposition = 'loaded';
UPDATE patient_xref SET survivor_legacy_id = (
  SELECT e.anchor_id FROM pat_email_anchor e JOIN stg_patients p ON p.email_norm = e.email_norm WHERE p.legacy_id = patient_xref.legacy_id)
WHERE disposition = 'merged';
UPDATE patient_xref SET target_id = (SELECT x.target_id FROM patient_xref x WHERE x.legacy_id = patient_xref.survivor_legacy_id)
WHERE disposition = 'merged';
