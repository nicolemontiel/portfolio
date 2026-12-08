-- id: V07
-- title: Every field meets the new system's own validation rules
-- why: The new system checks these rules when staff type data in. Migrated data skips the screen, so SQL has to check it instead.
-- expect: no rows
SELECT 'patient' AS entity, id, 'email format (same pattern as the registration form)' AS rule, email AS value
FROM main.patients WHERE NOT (email REGEXP '^[^\s@]+@[^\s@]+\.[^\s@]+$') OR email <> trim(email)
UNION ALL
SELECT 'patient', id, 'phone must be exactly 10 digits', phone
FROM main.patients WHERE length(phone) <> 10 OR phone GLOB '*[^0-9]*'
UNION ALL
SELECT 'patient', id, 'date of birth must be a real YYYY-MM-DD date', dob
FROM main.patients WHERE date(dob) IS NOT dob
UNION ALL
SELECT 'patient', id, 'date of birth must be 1900-01-01 or later and not in the future', dob
FROM main.patients WHERE date(dob) = dob AND (dob < '1900-01-01' OR dob > (SELECT value FROM stg.cfg WHERE key = 'legacy_export_date'))
UNION ALL
SELECT 'patient', id, 'first and last name 1-50 characters', first_name || ' ' || last_name
FROM main.patients WHERE length(first_name) NOT BETWEEN 1 AND 50 OR length(last_name) NOT BETWEEN 1 AND 50
UNION ALL
SELECT 'appointment', id, 'reason 1-200 characters', length(reason) || ' characters'
FROM main.appointments WHERE length(reason) NOT BETWEEN 1 AND 200
UNION ALL
SELECT 'appointment', id, 'status must be booked or cancelled', status
FROM main.appointments WHERE status NOT IN ('booked', 'cancelled');
