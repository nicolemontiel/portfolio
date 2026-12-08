-- No-show rate with and without a reminder.
-- Only bookings made 2+ days ahead (a reminder was possible) and with a trustworthy flag (Y or N).
SELECT
  reminder_sent,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate
FROM appointments
WHERE reminder_eligible = 1 AND reminder_sent IN ('Y', 'N')
GROUP BY reminder_sent
ORDER BY reminder_sent DESC;
