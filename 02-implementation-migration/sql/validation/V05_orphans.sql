-- id: V05
-- title: No orphans: every appointment has a patient and a slot, every slot a provider, every notification an appointment
-- why: An orphan is a record pointing at something that does not exist. Staff would see blank names or the screen would error.
-- expect: no rows
SELECT 'appointment has no patient' AS problem, a.id AS record_id, a.patient_id AS points_to
FROM main.appointments a LEFT JOIN main.patients p ON p.id = a.patient_id WHERE p.id IS NULL
UNION ALL
SELECT 'appointment has no slot', a.id, a.slot_id
FROM main.appointments a LEFT JOIN main.slots s ON s.id = a.slot_id WHERE s.id IS NULL
UNION ALL
SELECT 'slot has no provider', s.id, s.provider_id
FROM main.slots s LEFT JOIN main.providers v ON v.id = s.provider_id WHERE v.id IS NULL
UNION ALL
SELECT 'notification has no appointment', n.id, n.appointment_id
FROM main.notifications n LEFT JOIN main.appointments a ON a.id = n.appointment_id WHERE a.id IS NULL;
