-- id: V16
-- title: Every planted data problem was caught with the expected handling
-- why: The answer key (data/ground-truth/planted-issues.json) lists every problem planted on purpose. The migration never reads it; this query scores the migration against it.
-- expect: all rows pass
SELECT g.id, g.entity, g.legacy_id, g.type, g.expected_issue,
       (SELECT group_concat(DISTINCT e.issue) FROM stg.exceptions e WHERE e.entity = g.entity AND e.legacy_id = g.legacy_id) AS logged_issues,
       EXISTS (SELECT 1 FROM stg.exceptions e WHERE e.entity = g.entity AND e.legacy_id = g.legacy_id AND e.issue = g.expected_issue) AS pass
FROM temp.ground_truth g
ORDER BY g.id;
