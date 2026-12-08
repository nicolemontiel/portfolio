-- id: V15
-- title: Every rejected or merged record has a logged reason, and every logged rejection really was held back
-- why: Staff must be able to answer "where did this patient go?" for every record that did not load as-is.
-- expect: no rows
SELECT 'rejected without a logged reason' AS problem, 'patient' AS entity, x.legacy_id
FROM stg.patient_xref x WHERE x.disposition = 'rejected'
  AND NOT EXISTS (SELECT 1 FROM stg.exceptions e WHERE e.entity = 'patient' AND e.legacy_id = x.legacy_id AND e.disposition = 'rejected')
UNION ALL
SELECT 'merged without a logged reason', 'patient', x.legacy_id
FROM stg.patient_xref x WHERE x.disposition = 'merged'
  AND NOT EXISTS (SELECT 1 FROM stg.exceptions e WHERE e.entity = 'patient' AND e.legacy_id = x.legacy_id AND e.disposition = 'merged')
UNION ALL
SELECT 'rejected without a logged reason', 'appointment', x.legacy_id
FROM stg.appt_xref x WHERE x.disposition = 'rejected'
  AND NOT EXISTS (SELECT 1 FROM stg.exceptions e WHERE e.entity = 'appointment' AND e.legacy_id = x.legacy_id AND e.disposition = 'rejected')
UNION ALL
SELECT 'rejected without a logged reason', 'provider', x.legacy_id
FROM stg.provider_xref x WHERE x.disposition IN ('rejected', 'merged')
  AND NOT EXISTS (SELECT 1 FROM stg.exceptions e WHERE e.entity = 'provider' AND e.legacy_id = x.legacy_id AND e.disposition = x.disposition)
UNION ALL
SELECT 'logged as rejected but loaded anyway', e.entity, e.legacy_id
FROM stg.exceptions e
LEFT JOIN stg.patient_xref p ON e.entity = 'patient' AND p.legacy_id = e.legacy_id
LEFT JOIN stg.appt_xref a ON e.entity = 'appointment' AND a.legacy_id = e.legacy_id
LEFT JOIN stg.provider_xref v ON e.entity = 'provider' AND v.legacy_id = e.legacy_id
WHERE e.disposition = 'rejected' AND coalesce(p.disposition, a.disposition, v.disposition) <> 'rejected';
