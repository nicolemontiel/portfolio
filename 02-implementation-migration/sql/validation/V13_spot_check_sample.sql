-- id: V13
-- title: Spot check: a fixed sample of loaded appointments matches the raw legacy export field by field
-- why: Counts can balance while values are wrong. This traces records back to the original CSV text, the way a person would check by hand.
-- expect: all rows pass
-- Sample: every 75th loaded appointment by legacy ID (deterministic, about 12 rows).
-- It compares against the RAW tables (CSV text as exported), not the staged ones, so a bug in staging cannot hide.
WITH sample AS (
  SELECT legacy_id, target_id FROM (
    SELECT x.legacy_id, x.target_id, row_number() OVER (ORDER BY x.legacy_id) AS rn
    FROM stg.appt_xref x WHERE x.disposition = 'loaded')
  WHERE rn % 75 = 1
), joined AS (
  SELECT sm.legacy_id, a.id AS new_id,
         trim(rp.last_name) AS legacy_last_name, p.last_name AS new_last_name,
         rp.dob AS legacy_dob, strftime('%m/%d/%Y', p.dob) AS new_dob_as_legacy,
         coalesce(cw.new_provider_name, trim(rv.prov_name)) AS expected_provider, v.name AS new_provider,
         r.appt_date || ' ' || r.appt_time AS legacy_when,
         datetime(s.starts_at, '-' || (SELECT value FROM stg.cfg WHERE key = 'utc_offset_hours') || ' hours') AS local_start,
         r.status_cd AS legacy_status, m.new_status AS expected_status, a.status AS new_status,
         trim(r.reason) AS legacy_reason, a.reason AS new_reason
  FROM sample sm
  JOIN stg.raw_appointments r ON CAST(r.appt_id AS INTEGER) = sm.legacy_id
  JOIN main.appointments a ON a.id = sm.target_id
  JOIN main.patients p ON p.id = a.patient_id
  JOIN main.slots s ON s.id = a.slot_id
  JOIN main.providers v ON v.id = s.provider_id
  JOIN stg.raw_patients rp ON rp.pat_id = r.pat_id
  JOIN stg.raw_providers rv ON rv.prov_id = r.prov_id
  LEFT JOIN stg.cfg_provider_crosswalk cw ON cw.legacy_prov_id = r.prov_id
  LEFT JOIN stg.cfg_status_map m ON m.legacy_status = r.status_cd
), t AS (
  SELECT *,
         -- turn the stored UTC time back into the legacy "MM/DD/YYYY hh:mm AM" text
         strftime('%m/%d/%Y', local_start) || ' ' ||
         printf('%02d:%s %s', (CAST(strftime('%H', local_start) AS INTEGER) + 11) % 12 + 1, strftime('%M', local_start),
                CASE WHEN CAST(strftime('%H', local_start) AS INTEGER) < 12 THEN 'AM' ELSE 'PM' END) AS new_when_as_legacy
  FROM joined
)
SELECT legacy_id, new_id, legacy_last_name, new_last_name, legacy_dob, new_dob_as_legacy, expected_provider, new_provider,
       legacy_when, new_when_as_legacy, legacy_status, new_status,
       CASE WHEN legacy_last_name = new_last_name
             AND legacy_dob = new_dob_as_legacy
             AND expected_provider = new_provider
             AND legacy_when = new_when_as_legacy
             AND expected_status IS new_status
             AND (legacy_reason = new_reason
                  OR (length(legacy_reason) > 200 AND new_reason = substr(legacy_reason, 1, 197) || '...'))
            THEN 1 ELSE 0 END AS pass
FROM t ORDER BY legacy_id;
