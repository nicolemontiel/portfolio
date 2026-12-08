-- id: V08
-- title: No double-booking: one booked appointment per slot, one slot per provider and time, one booking per patient and time
-- why: A double-booked slot means two patients arrive for one provider at once.
-- expect: no rows
SELECT 'slot has more than one booked appointment' AS problem, slot_id AS ref, count(*) AS how_many
FROM main.appointments WHERE status = 'booked' GROUP BY slot_id HAVING count(*) > 1
UNION ALL
SELECT 'provider has two slots at the same time', provider_id || ' @ ' || starts_at, count(*)
FROM main.slots GROUP BY provider_id, starts_at HAVING count(*) > 1
UNION ALL
SELECT 'provider has two booked appointments at the same time', s.provider_id || ' @ ' || s.starts_at, count(*)
FROM main.appointments a JOIN main.slots s ON s.id = a.slot_id
WHERE a.status = 'booked' GROUP BY s.provider_id, s.starts_at HAVING count(*) > 1
UNION ALL
SELECT 'patient has two booked appointments at the same time', a.patient_id || ' @ ' || s.starts_at, count(*)
FROM main.appointments a JOIN main.slots s ON s.id = a.slot_id
WHERE a.status = 'booked' GROUP BY a.patient_id, s.starts_at HAVING count(*) > 1;
