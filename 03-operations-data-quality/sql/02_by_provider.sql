-- No-show rate and fill rate by provider, with the case mix that explains differences.
WITH RECURSIVE days(d) AS (
  SELECT '2025-01-01' UNION ALL SELECT date(d, '+1 day') FROM days WHERE d < '2025-12-31'
),
capacity AS (
  SELECT s.provider_id,
         SUM((strftime('%s', '2000-01-01 ' || s.session_end) - strftime('%s', '2000-01-01 ' || s.session_start)) / 60) AS minutes
  FROM days d
  JOIN provider_schedule s ON s.weekday = CAST(strftime('%w', d.d) AS INTEGER)
  WHERE d.d NOT IN (SELECT closure_date FROM clinic_closures)
    AND NOT EXISTS (SELECT 1 FROM provider_time_off t WHERE t.provider_id = s.provider_id AND t.off_date = d.d)
  GROUP BY s.provider_id
)
SELECT
  a.provider_id,
  a.provider_name,
  SUM(a.status IN ('Completed', 'No-show')) AS rate_base,
  SUM(a.status = 'No-show') AS no_shows,
  1.0 * SUM(a.status = 'No-show') / SUM(a.status IN ('Completed', 'No-show')) AS no_show_rate,
  1.0 * SUM(a.status IN ('Completed', 'No-show') AND a.lead_time_days >= 15)
      / SUM(a.status IN ('Completed', 'No-show') AND a.lead_time_days IS NOT NULL) AS long_lead_share,
  1.0 * SUM(CASE WHEN a.status IN ('Completed', 'No-show', 'Late cancel') AND a.start_in_clinic_hours = 1 THEN a.duration_min ELSE 0 END)
      / c.minutes AS fill_rate
FROM appointments a
JOIN capacity c ON c.provider_id = a.provider_id
GROUP BY a.provider_id, a.provider_name, c.minutes
ORDER BY a.provider_id;
