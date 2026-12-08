-- No-show rate by booking channel, and how often eligible bookings got a reminder.
-- Reminder coverage counts only bookings made 2+ days ahead with a trustworthy flag (Y or N).
SELECT
  booking_channel,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate,
  1.0 * SUM(status IN ('Completed', 'No-show') AND reminder_eligible = 1 AND reminder_sent = 'Y')
      / SUM(status IN ('Completed', 'No-show') AND reminder_eligible = 1 AND reminder_sent IN ('Y', 'N')) AS reminder_coverage
FROM appointments
GROUP BY booking_channel
ORDER BY booking_channel;
