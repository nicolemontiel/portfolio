-- id: V10
-- title: Every loaded appointment is after go-live and inside clinic hours (Mon-Fri, configured hours, on the hour)
-- why: Appointments in the past or at 6:30 AM are data errors. On the new schedule they would block real slots or confuse staff.
-- expect: no rows
WITH t AS (
  SELECT a.id, s.starts_at,
         datetime(s.starts_at, '-' || (SELECT value FROM stg.cfg WHERE key = 'utc_offset_hours') || ' hours') AS local_start
  FROM main.appointments a JOIN main.slots s ON s.id = a.slot_id
)
SELECT id AS appointment_id, local_start,
       CASE WHEN local_start < (SELECT value FROM stg.cfg WHERE key = 'cutover_local') THEN 'before go-live'
            ELSE 'outside clinic hours' END AS problem
FROM t
WHERE local_start < (SELECT value FROM stg.cfg WHERE key = 'cutover_local')
   OR CAST(strftime('%H', local_start) AS INTEGER) NOT IN (SELECT value FROM json_each((SELECT value FROM stg.cfg WHERE key = 'slot_hours_json')))
   OR strftime('%M', local_start) <> '00'
   OR CAST(strftime('%w', local_start) AS INTEGER) NOT IN (SELECT value FROM json_each((SELECT value FROM stg.cfg WHERE key = 'slot_weekdays_json')));
