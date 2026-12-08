-- id: V04
-- title: Patients with the same name and date of birth are all flagged for human review
-- why: These might be one person with two emails. Merging them automatically is unsafe, so each one must be on the review list.
-- expect: no rows
WITH groups AS (
  SELECT lower(first_name) AS f, lower(last_name) AS l, dob, min(id) AS first_id
  FROM main.patients
  GROUP BY lower(first_name), lower(last_name), dob
  HAVING count(*) > 1
)
SELECT p.id, p.first_name, p.last_name, p.dob, g.first_id AS same_as_patient
FROM main.patients p
JOIN groups g ON lower(p.first_name) = g.f AND lower(p.last_name) = g.l AND p.dob = g.dob
WHERE p.id <> g.first_id
  AND p.id NOT IN (
    SELECT x.target_id FROM stg.patient_xref x
    JOIN stg.exceptions e ON e.entity = 'patient' AND e.legacy_id = x.legacy_id AND e.issue = 'possible_duplicate');
