-- Lead time and reminder together: does the reminder gap hold in every lead-time band?
SELECT
  lead_time_band,
  reminder_sent,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate
FROM appointments
WHERE reminder_eligible = 1 AND reminder_sent IN ('Y', 'N')
GROUP BY lead_time_band, reminder_sent
ORDER BY CASE lead_time_band
  WHEN '2-7 days' THEN 2 WHEN '8-14 days' THEN 3 WHEN '15-30 days' THEN 4 WHEN '31+ days' THEN 5 ELSE 6 END,
  reminder_sent DESC;
