-- Why the clinic's reports disagreed: three ways the no-show rate was being calculated.
-- A and B run on the RAW extract (appointments_raw); C is the agreed definition on cleaned data.
SELECT
  'A. Raw rows, exact "No-Show" over all rows' AS method,
  SUM(status = 'No-Show') AS numerator,
  COUNT(*) AS denominator,
  1.0 * SUM(status = 'No-Show') / COUNT(*) AS no_show_rate
FROM appointments_raw
UNION ALL
SELECT
  'B. Raw rows, any spelling of no-show over exact "Completed" + "No-Show"',
  SUM(lower(replace(replace(trim(status), '-', ''), ' ', '')) = 'noshow'),
  SUM(status IN ('Completed', 'No-Show')),
  1.0 * SUM(lower(replace(replace(trim(status), '-', ''), ' ', '')) = 'noshow') / SUM(status IN ('Completed', 'No-Show'))
FROM appointments_raw
UNION ALL
SELECT
  'C. Cleaned data, No-shows over Completed + No-shows (agreed definition)',
  SUM(status = 'No-show'),
  SUM(status IN ('Completed', 'No-show')),
  1.0 * SUM(status = 'No-show') / SUM(status IN ('Completed', 'No-show'))
FROM appointments;
