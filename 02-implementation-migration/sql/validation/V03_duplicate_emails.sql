-- id: V03
-- title: No two patients share an email, ignoring case and spaces
-- why: The new system treats email as the patient's unique login. Duplicates split a patient's history and double their reminders.
-- expect: no rows
SELECT lower(trim(email)) AS email_key,
       count(*)           AS patients,
       group_concat(id)   AS patient_ids
FROM main.patients
GROUP BY lower(trim(email))
HAVING count(*) > 1;
