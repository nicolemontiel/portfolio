-- No-show rate by appointment type, with average lead time (days booked ahead).
SELECT
  appointment_type,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate,
  AVG(CASE WHEN status IN ('Completed', 'No-show') THEN lead_time_days END) AS avg_lead_time_days
FROM appointments
GROUP BY appointment_type
ORDER BY appointment_type;
