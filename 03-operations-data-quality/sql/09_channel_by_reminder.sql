-- Booking channel within each reminder group: is "online" the problem, or the missing reminder?
SELECT
  booking_channel,
  reminder_sent,
  SUM(status IN ('Completed', 'No-show')) AS rate_base,
  SUM(status = 'No-show') AS no_shows,
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show')) AS no_show_rate
FROM appointments
WHERE reminder_eligible = 1 AND reminder_sent IN ('Y', 'N') AND booking_channel <> 'Unknown'
GROUP BY booking_channel, reminder_sent
ORDER BY booking_channel, reminder_sent DESC;
