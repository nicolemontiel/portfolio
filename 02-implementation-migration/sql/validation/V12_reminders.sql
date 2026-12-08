-- id: V12
-- title: Each booked appointment has exactly one 24-hour reminder; no confirmations are queued; no reminder is due before go-live
-- why: Missing reminders raise no-shows. Mass confirmations at go-live would spam every patient. A reminder due before go-live would fire the moment the system starts.
-- expect: no rows
SELECT 'booked appointment without exactly one correct 24-hour reminder' AS problem, a.id AS ref
FROM main.appointments a JOIN main.slots s ON s.id = a.slot_id
WHERE a.status = 'booked'
  AND (SELECT count(*) FROM main.notifications n
       WHERE n.appointment_id = a.id AND n.kind = 'reminder_24h' AND n.status = 'scheduled'
         AND n.send_at = strftime('%Y-%m-%dT%H:%M:%S.000Z', s.starts_at, '-24 hours')) <> 1
UNION ALL
SELECT 'reminder scheduled for a cancelled appointment', n.appointment_id
FROM main.notifications n JOIN main.appointments a ON a.id = n.appointment_id
WHERE a.status = 'cancelled' AND n.status = 'scheduled'
UNION ALL
SELECT 'confirmation queued for a migrated appointment', n.appointment_id
FROM main.notifications n WHERE n.kind = 'confirmation'
UNION ALL
SELECT 'reminder due before go-live', n.appointment_id
FROM main.notifications n WHERE n.status = 'scheduled' AND n.send_at < (SELECT value FROM stg.cfg WHERE key = 'cutover_utc');
