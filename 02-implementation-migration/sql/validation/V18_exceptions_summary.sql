-- id: V18
-- title: Exceptions by type (information for the go-live meeting and the front-desk work list)
-- why: Shows how much clean-up work each problem type creates, and who needs to do it.
-- expect: info
SELECT entity, rule_id, issue, disposition, count(*) AS records
FROM stg.exceptions
GROUP BY entity, rule_id, issue, disposition
ORDER BY CASE disposition WHEN 'rejected' THEN 1 WHEN 'flagged' THEN 2 WHEN 'merged' THEN 3 ELSE 4 END, records DESC, rule_id;
