-- id: V06
-- title: The database's own foreign-key check finds no broken references
-- why: Same goal as V05, but uses SQLite's built-in check, so it covers every declared relationship, including ones we might forget to write by hand.
-- expect: no rows
SELECT "table" AS child_table, rowid AS child_rowid, parent AS parent_table, fkid
FROM pragma_foreign_key_check(NULL, 'main');
