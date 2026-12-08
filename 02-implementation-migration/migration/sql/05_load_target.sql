-- Step 5: LOAD into the new system (tgt = Project 01's schema, unchanged). Foreign keys are ON.

INSERT INTO tgt.providers (id, name, specialty)
SELECT x.target_id, p.new_provider_name, p.new_specialty
FROM provider_xref x JOIN stg_providers p ON p.legacy_id = x.legacy_id
WHERE x.disposition = 'loaded' ORDER BY x.target_id;

-- Emails are stored trimmed and lower-case, so the new system's duplicate check works on them.
INSERT INTO tgt.patients (id, first_name, last_name, email, dob, phone, created_at)
SELECT x.target_id, p.first_name, p.last_name, p.email_norm, p.dob_iso, p.phone_digits,
       coalesce(p.created_iso, (SELECT value FROM cfg WHERE key = 'legacy_export_date') || 'T12:00:00.000Z')
FROM patient_xref x JOIN stg_patients p ON p.legacy_id = x.legacy_id
WHERE x.disposition = 'loaded' ORDER BY x.target_id;

INSERT INTO tgt.slots (id, provider_id, starts_at, is_open)
SELECT slot_id, target_provider_id, starts_at, 1 FROM slot_template ORDER BY slot_id;

INSERT INTO tgt.appointments (id, patient_id, slot_id, reason, status, created_at)
SELECT x.target_id, c.target_patient_id, c.slot_id,
       CASE WHEN coalesce(a.reason, '') = '' THEN 'Not recorded in legacy system'
            WHEN length(a.reason) > CAST((SELECT value FROM cfg WHERE key = 'reason_max_chars') AS INTEGER)
              THEN substr(a.reason, 1, CAST((SELECT value FROM cfg WHERE key = 'reason_max_chars') AS INTEGER) - 3) || '...'
            ELSE a.reason END,
       c.new_status,
       coalesce(a.created_iso, (SELECT value FROM cfg WHERE key = 'legacy_export_date') || 'T12:00:00.000Z')
FROM appt_xref x
JOIN apt_candidates c ON c.legacy_id = x.legacy_id
JOIN stg_appointments a ON a.legacy_id = x.legacy_id
WHERE x.disposition = 'loaded' ORDER BY x.target_id;

-- A booked slot is closed; cancelled appointments leave their slot open (same rule as the new system).
UPDATE tgt.slots SET is_open = 0 WHERE id IN (SELECT slot_id FROM tgt.appointments WHERE status = 'booked');

-- 24-hour reminders for booked appointments. No confirmation messages: patients already have their
-- appointments, and queueing hundreds of confirmations at go-live would spam them (decision DEC-04).
INSERT INTO tgt.notifications (appointment_id, kind, send_at, status)
SELECT a.id, 'reminder_24h', strftime('%Y-%m-%dT%H:%M:%S.000Z', s.starts_at, '-24 hours'), 'scheduled'
FROM tgt.appointments a JOIN tgt.slots s ON s.id = a.slot_id
WHERE a.status = 'booked' ORDER BY a.id;
