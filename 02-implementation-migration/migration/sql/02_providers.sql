-- Step 2: PROVIDERS. Rules PRV-01..03, then the provider cross-reference and the slot template.

-- PRV-01: inactive provider (not moved to the new system)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'provider', legacy_id, 'PRV-01', 'provider_inactive', 'rejected',
       'Provider is inactive in the legacy system and is not set up in the new one', legacy_name
FROM stg_providers WHERE active <> 'Y';

-- PRV-03: active provider with no crosswalk entry (configuration gap)
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'provider', legacy_id, 'PRV-03', 'provider_unmapped', 'rejected',
       'Active provider has no entry in the provider crosswalk', legacy_name
FROM stg_providers WHERE active = 'Y' AND new_provider_name IS NULL;

-- PRV-02: two legacy records that the crosswalk maps to the same person. The lowest legacy ID survives.
INSERT INTO exceptions (entity, legacy_id, rule_id, issue, disposition, detail, original_value)
SELECT 'provider', p.legacy_id, 'PRV-02', 'provider_duplicate_merged', 'merged',
       'Same person as legacy provider ' || s.legacy_id || ' ("' || s.legacy_name || '"); merged into it', p.legacy_name
FROM stg_providers p
JOIN stg_providers s ON s.new_provider_name = p.new_provider_name AND s.active = 'Y' AND s.legacy_id < p.legacy_id
WHERE p.active = 'Y'
  AND s.legacy_id = (SELECT min(legacy_id) FROM stg_providers WHERE new_provider_name = p.new_provider_name AND active = 'Y');

-- Cross-reference: legacy provider -> provider in the new system
CREATE TABLE provider_xref (legacy_id INTEGER PRIMARY KEY, disposition TEXT NOT NULL, target_id INTEGER, survivor_legacy_id INTEGER);
INSERT INTO provider_xref (legacy_id, disposition)
SELECT legacy_id,
       CASE WHEN EXISTS (SELECT 1 FROM exceptions e WHERE e.entity = 'provider' AND e.legacy_id = p.legacy_id AND e.disposition = 'rejected') THEN 'rejected'
            WHEN EXISTS (SELECT 1 FROM exceptions e WHERE e.entity = 'provider' AND e.legacy_id = p.legacy_id AND e.disposition = 'merged') THEN 'merged'
            ELSE 'loaded' END
FROM stg_providers p;
UPDATE provider_xref SET target_id = (
  SELECT n FROM (SELECT legacy_id, row_number() OVER (ORDER BY legacy_id) AS n FROM provider_xref WHERE disposition = 'loaded') r
  WHERE r.legacy_id = provider_xref.legacy_id)
WHERE disposition = 'loaded';
UPDATE provider_xref SET survivor_legacy_id = (
  SELECT min(s.legacy_id) FROM stg_providers s JOIN stg_providers p ON p.legacy_id = provider_xref.legacy_id
  WHERE s.new_provider_name = p.new_provider_name AND s.active = 'Y')
WHERE disposition = 'merged';
UPDATE provider_xref SET target_id = (SELECT x.target_id FROM provider_xref x WHERE x.legacy_id = provider_xref.survivor_legacy_id)
WHERE disposition = 'merged';

-- Slot template from the configuration workbook: Mon-Fri, configured hours, for every loaded provider.
CREATE TABLE slot_template AS
WITH RECURSIVE days(day) AS (
  SELECT (SELECT value FROM cfg WHERE key = 'slot_window_start')
  UNION ALL
  SELECT date(day, '+1 day') FROM days WHERE day < (SELECT value FROM cfg WHERE key = 'slot_window_end')
), grid AS (
  SELECT x.target_id AS target_provider_id,
         d.day || ' ' || printf('%02d:00', h.value) AS local_start
  FROM provider_xref x
  CROSS JOIN days d
  CROSS JOIN json_each((SELECT value FROM cfg WHERE key = 'slot_hours_json')) h
  WHERE x.disposition = 'loaded'
    AND CAST(strftime('%w', d.day) AS INTEGER) IN (SELECT value FROM json_each((SELECT value FROM cfg WHERE key = 'slot_weekdays_json')))
)
SELECT row_number() OVER (ORDER BY target_provider_id, local_start) AS slot_id,
       target_provider_id,
       local_start,
       strftime('%Y-%m-%dT%H:%M:%S.000Z', local_start, '+' || (SELECT value FROM cfg WHERE key = 'utc_offset_hours') || ' hours') AS starts_at
FROM grid;
CREATE UNIQUE INDEX slot_template_key ON slot_template (target_provider_id, starts_at);
