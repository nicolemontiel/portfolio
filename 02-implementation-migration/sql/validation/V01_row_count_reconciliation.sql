-- id: V01
-- title: Row counts reconcile: source = staged = loaded + merged + rejected, and loaded = rows in the new system
-- why: Proves no record was lost or invented. Every legacy row must land in exactly one bucket.
-- expect: all rows pass
WITH counts AS (
  SELECT 'providers' AS entity,
         (SELECT rows FROM temp.src_counts WHERE entity = 'providers')         AS source_rows,
         (SELECT count(*) FROM stg.stg_providers)                              AS staged,
         (SELECT count(*) FROM stg.provider_xref WHERE disposition = 'loaded')   AS loaded,
         (SELECT count(*) FROM stg.provider_xref WHERE disposition = 'merged')   AS merged,
         (SELECT count(*) FROM stg.provider_xref WHERE disposition = 'rejected') AS rejected,
         (SELECT count(*) FROM main.providers)                                 AS in_new_system
  UNION ALL
  SELECT 'patients',
         (SELECT rows FROM temp.src_counts WHERE entity = 'patients'),
         (SELECT count(*) FROM stg.stg_patients),
         (SELECT count(*) FROM stg.patient_xref WHERE disposition = 'loaded'),
         (SELECT count(*) FROM stg.patient_xref WHERE disposition = 'merged'),
         (SELECT count(*) FROM stg.patient_xref WHERE disposition = 'rejected'),
         (SELECT count(*) FROM main.patients)
  UNION ALL
  SELECT 'appointments',
         (SELECT rows FROM temp.src_counts WHERE entity = 'appointments'),
         (SELECT count(*) FROM stg.stg_appointments),
         (SELECT count(*) FROM stg.appt_xref WHERE disposition = 'loaded'),
         (SELECT count(*) FROM stg.appt_xref WHERE disposition = 'merged'),
         (SELECT count(*) FROM stg.appt_xref WHERE disposition = 'rejected'),
         (SELECT count(*) FROM main.appointments)
)
SELECT *,
       CASE WHEN source_rows = staged
             AND staged = loaded + merged + rejected
             AND loaded = in_new_system THEN 1 ELSE 0 END AS pass
FROM counts;
