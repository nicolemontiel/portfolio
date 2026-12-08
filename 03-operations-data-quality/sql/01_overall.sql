-- Headline KPIs for 2025. Definitions: docs/kpi-definitions.md
-- No-show rate = No-shows / (Completed + No-shows). Cancelled, Late cancel and Unknown are excluded from it.
WITH RECURSIVE days(d) AS (
  SELECT '2025-01-01' UNION ALL SELECT date(d, '+1 day') FROM days WHERE d < '2025-12-31'
),
capacity AS (            -- bookable provider minutes per provider per day, from the schedule template
  SELECT s.provider_id, d.d AS day,
         SUM((strftime('%s', '2000-01-01 ' || s.session_end) - strftime('%s', '2000-01-01 ' || s.session_start)) / 60) AS minutes
  FROM days d
  JOIN provider_schedule s ON s.weekday = CAST(strftime('%w', d.d) AS INTEGER)
  WHERE d.d NOT IN (SELECT closure_date FROM clinic_closures)
    AND NOT EXISTS (SELECT 1 FROM provider_time_off t WHERE t.provider_id = s.provider_id AND t.off_date = d.d)
  GROUP BY s.provider_id, d.d
),
lead AS (                -- for the median: bookings with a known status and a known lead time
  SELECT lead_time_days AS v,
         ROW_NUMBER() OVER (ORDER BY lead_time_days) AS rn,
         COUNT(*) OVER () AS n
  FROM appointments
  WHERE status <> 'Unknown' AND lead_time_days IS NOT NULL
),
a AS (
  SELECT
    COUNT(*) AS clean_rows,
    SUM(status <> 'Unknown') AS known_status,
    SUM(status = 'Unknown') AS unknown_status,
    SUM(status = 'Completed') AS completed,
    SUM(status = 'No-show') AS no_shows,
    SUM(status = 'Late cancel') AS late_cancels,
    SUM(status = 'Cancelled') AS cancellations,
    AVG(CASE WHEN status <> 'Unknown' THEN lead_time_days END) AS avg_lead_time_days,
    SUM(CASE WHEN status IN ('Completed', 'No-show', 'Late cancel') AND start_in_clinic_hours = 1 THEN duration_min ELSE 0 END) AS scheduled_minutes,
    SUM(CASE WHEN status = 'Completed' AND start_in_clinic_hours = 1 THEN duration_min ELSE 0 END) AS completed_minutes,
    SUM(CASE WHEN status IN ('No-show', 'Late cancel') THEN duration_min ELSE 0 END) AS lost_minutes
  FROM appointments
)
SELECT
  a.clean_rows, a.known_status, a.unknown_status, a.completed, a.no_shows, a.late_cancels, a.cancellations,
  1.0 * a.no_shows / (a.completed + a.no_shows) AS no_show_rate,
  1.0 * a.late_cancels / (a.completed + a.no_shows + a.late_cancels) AS late_cancel_rate,
  1.0 * (a.cancellations + a.late_cancels) / a.known_status AS cancellation_rate,
  (SELECT AVG(v) FROM lead WHERE rn IN ((n + 1) / 2, (n + 2) / 2)) AS median_lead_time_days,
  a.avg_lead_time_days,
  (SELECT SUM(minutes) FROM capacity) AS available_minutes,
  a.scheduled_minutes, a.completed_minutes, a.lost_minutes,
  1.0 * a.scheduled_minutes / (SELECT SUM(minutes) FROM capacity) AS fill_rate,
  1.0 * a.completed_minutes / (SELECT SUM(minutes) FROM capacity) AS utilization_rate,
  a.lost_minutes / 60.0 AS lost_provider_hours
FROM a;
