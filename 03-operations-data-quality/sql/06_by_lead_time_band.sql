-- No-show rate by how far ahead the appointment was booked.
SELECT
  lead_time_band,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate
FROM appointments
GROUP BY lead_time_band
ORDER BY CASE lead_time_band
  WHEN '0-1 days' THEN 1 WHEN '2-7 days' THEN 2 WHEN '8-14 days' THEN 3
  WHEN '15-30 days' THEN 4 WHEN '31+ days' THEN 5 ELSE 6 END;
