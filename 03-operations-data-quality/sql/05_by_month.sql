-- No-show rate, recorded reminder coverage and fill rate by month.
-- Reminder coverage is NULL for a month whose reminder flag was set to Unknown during cleaning.
WITH RECURSIVE days(d) AS (
  SELECT '2025-01-01' UNION ALL SELECT date(d, '+1 day') FROM days WHERE d < '2025-12-31'
),
capacity AS (
  SELECT substr(d.d, 1, 7) AS appt_month,
         SUM((strftime('%s', '2000-01-01 ' || s.session_end) - strftime('%s', '2000-01-01 ' || s.session_start)) / 60) AS minutes
  FROM days d
  JOIN provider_schedule s ON s.weekday = CAST(strftime('%w', d.d) AS INTEGER)
  WHERE d.d NOT IN (SELECT closure_date FROM clinic_closures)
    AND NOT EXISTS (SELECT 1 FROM provider_time_off t WHERE t.provider_id = s.provider_id AND t.off_date = d.d)
  GROUP BY substr(d.d, 1, 7)
)
SELECT
  a.appt_month,
  SUM(a.status IN ('Completed', 'No-show')) AS rate_base,
  SUM(a.status = 'No-show') AS no_shows,
  1.0 * SUM(a.status = 'No-show') / SUM(a.status IN ('Completed', 'No-show')) AS no_show_rate,
  1.0 * SUM(a.status IN ('Completed', 'No-show') AND a.reminder_eligible = 1 AND a.reminder_sent = 'Y')
      / NULLIF(SUM(a.status IN ('Completed', 'No-show') AND a.reminder_eligible = 1 AND a.reminder_sent IN ('Y', 'N')), 0) AS reminder_coverage,
  1.0 * SUM(CASE WHEN a.status IN ('Completed', 'No-show', 'Late cancel') AND a.start_in_clinic_hours = 1 THEN a.duration_min ELSE 0 END)
      / c.minutes AS fill_rate
FROM appointments a
JOIN capacity c ON c.appt_month = a.appt_month
GROUP BY a.appt_month, c.minutes
ORDER BY a.appt_month;
