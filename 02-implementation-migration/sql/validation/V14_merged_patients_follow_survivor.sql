-- id: V14
-- title: Appointments of merged duplicate patients moved to the surviving patient record
-- why: If the duplicate record is dropped but its appointments are not re-pointed, those visits vanish or become orphans.
-- expect: no rows
SELECT sa.legacy_id AS legacy_appointment, sa.legacy_patient_id AS merged_patient, px.survivor_legacy_id AS survivor,
       a.patient_id AS new_patient_id, px.target_id AS expected_patient_id
FROM stg.stg_appointments sa
JOIN stg.patient_xref px ON px.legacy_id = sa.legacy_patient_id AND px.disposition = 'merged'
JOIN stg.appt_xref ax ON ax.legacy_id = sa.legacy_id AND ax.disposition = 'loaded'
JOIN main.appointments a ON a.id = ax.target_id
WHERE a.patient_id IS NOT px.target_id;
