-- id: V17
-- title: No false alarms: every exception matches a planted problem (or is the knock-on effect of a rejected patient)
-- why: Rules that fire on clean records create work for staff and hide the real problems. Knock-on rejections (patient_not_loaded) are expected and counted separately.
-- expect: no rows
SELECT e.entity, e.legacy_id, e.rule_id, e.issue, e.disposition, e.detail
FROM stg.exceptions e
WHERE e.issue <> 'patient_not_loaded'
  AND NOT EXISTS (SELECT 1 FROM temp.ground_truth g
                  WHERE g.entity = e.entity AND g.legacy_id = e.legacy_id AND g.expected_issue = e.issue)
ORDER BY e.entity, e.legacy_id;
