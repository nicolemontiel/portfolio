-- CONTROL RUN ONLY. A "naive" load: copy the export straight in, keep legacy IDs, no cleaning rules,
-- foreign keys off, unknown status codes default to 'booked'. This is what a rushed migration looks like.
-- It exists so the validation queries can be shown to catch real problems (a check that never fails proves nothing).

CREATE TABLE provider_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER, survivor_legacy_id INTEGER);
INSERT INTO provider_xref SELECT legacy_id, 'loaded', legacy_id, NULL FROM stg_providers;
CREATE TABLE patient_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER, survivor_legacy_id INTEGER);
INSERT INTO patient_xref SELECT legacy_id, 'loaded', legacy_id, NULL FROM stg_patients;
CREATE TABLE appt_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER);
INSERT INTO appt_xref SELECT legacy_id, 'loaded', legacy_id FROM stg_appointments;

INSERT INTO tgt.providers (id, name, specialty) SELECT legacy_id, legacy_name, legacy_specialty FROM stg_providers;

INSERT INTO tgt.patients (id, first_name, last_name, email, dob, phone, created_at)
SELECT legacy_id, first_name, last_name, trim(email_raw), coalesce(dob_iso, dob_raw), phone_raw, coalesce(created_iso, created_raw)
FROM stg_patients;

-- One slot per provider and time found in the export (no template).
CREATE TABLE naive_slots AS
SELECT row_number() OVER (ORDER BY legacy_provider_id, starts_at_utc) AS slot_id, legacy_provider_id, starts_at_utc
FROM (SELECT DISTINCT legacy_provider_id, starts_at_utc FROM stg_appointments);

INSERT INTO tgt.slots (id, provider_id, starts_at, is_open)
SELECT slot_id, legacy_provider_id, starts_at_utc, 1 FROM naive_slots;

INSERT INTO tgt.appointments (id, patient_id, slot_id, reason, status, created_at)
SELECT a.legacy_id, a.legacy_patient_id, s.slot_id, a.reason,
       coalesce(m.new_status, 'booked'),
       coalesce(a.created_iso, a.created_raw)
FROM stg_appointments a
JOIN naive_slots s ON s.legacy_provider_id = a.legacy_provider_id AND s.starts_at_utc = a.starts_at_utc
LEFT JOIN cfg_status_map m ON m.legacy_status = a.status_cd;

UPDATE tgt.slots SET is_open = 0 WHERE id IN (SELECT slot_id FROM tgt.appointments WHERE status = 'booked');

INSERT INTO tgt.notifications (appointment_id, kind, send_at, status)
SELECT a.id, 'reminder_24h', strftime('%Y-%m-%dT%H:%M:%S.000Z', s.starts_at, '-24 hours'), 'scheduled'
FROM tgt.appointments a JOIN tgt.slots s ON s.id = a.slot_id WHERE a.status = 'booked';
