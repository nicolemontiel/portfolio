-- id: V09
-- title: Every legacy status code is either mapped and loaded with the right new status, or unmapped and fully held back
-- why: An unknown code silently loaded as "booked" puts waitlist or phone-hold entries on the real schedule.
-- expect: all rows pass
WITH codes AS (
  SELECT status_cd, count(*) AS in_export FROM stg.stg_appointments GROUP BY status_cd
), loaded AS (
  SELECT s.status_cd, count(*) AS loaded, group_concat(DISTINCT a.status) AS loaded_as
  FROM stg.stg_appointments s
  JOIN stg.appt_xref x ON x.legacy_id = s.legacy_id AND x.disposition = 'loaded'
  JOIN main.appointments a ON a.id = x.target_id
  GROUP BY s.status_cd
), held AS (
  SELECT s.status_cd, count(*) AS held_unmapped
  FROM stg.exceptions e JOIN stg.stg_appointments s ON s.legacy_id = e.legacy_id
  WHERE e.entity = 'appointment' AND e.issue = 'status_unmapped'
  GROUP BY s.status_cd
)
SELECT c.status_cd AS legacy_code, c.in_export, m.new_status AS mapped_to,
       coalesce(l.loaded, 0) AS loaded, l.loaded_as, coalesce(h.held_unmapped, 0) AS held_unmapped,
       CASE WHEN m.new_status IS NOT NULL THEN (l.loaded_as IS NULL OR l.loaded_as = m.new_status)
            ELSE coalesce(l.loaded, 0) = 0 AND coalesce(h.held_unmapped, 0) = c.in_export END AS pass
FROM codes c
LEFT JOIN stg.cfg_status_map m ON m.legacy_status = c.status_cd
LEFT JOIN loaded l ON l.status_cd = c.status_cd
LEFT JOIN held h ON h.status_cd = c.status_cd
ORDER BY c.status_cd;
