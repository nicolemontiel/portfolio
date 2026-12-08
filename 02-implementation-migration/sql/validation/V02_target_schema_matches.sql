-- id: V02
-- title: The new system's tables and columns are exactly Project 01's schema (nothing added or missing)
-- why: The migration must fit the product as built. Extra columns would mean we changed the product to suit the data.
-- expect: no rows
WITH expected(tbl, col) AS (VALUES
  ('providers', 'id'), ('providers', 'name'), ('providers', 'specialty'),
  ('patients', 'id'), ('patients', 'first_name'), ('patients', 'last_name'), ('patients', 'email'),
  ('patients', 'dob'), ('patients', 'phone'), ('patients', 'created_at'),
  ('slots', 'id'), ('slots', 'provider_id'), ('slots', 'starts_at'), ('slots', 'is_open'),
  ('appointments', 'id'), ('appointments', 'patient_id'), ('appointments', 'slot_id'), ('appointments', 'reason'),
  ('appointments', 'status'), ('appointments', 'created_at'),
  ('notifications', 'id'), ('notifications', 'appointment_id'), ('notifications', 'kind'), ('notifications', 'send_at'), ('notifications', 'status')
), actual AS (
  SELECT m.name AS tbl, c.name AS col
  FROM main.sqlite_master m, pragma_table_info(m.name, 'main') c
  WHERE m.type = 'table'
)
SELECT 'missing in new system' AS problem, tbl, col FROM (SELECT tbl, col FROM expected EXCEPT SELECT tbl, col FROM actual)
UNION ALL
SELECT 'not in Project 01 schema', tbl, col FROM (SELECT tbl, col FROM actual EXCEPT SELECT tbl, col FROM expected);
