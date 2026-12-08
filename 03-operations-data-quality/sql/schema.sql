-- SQLite schema for the Maple Ridge no-show case study (fictional clinic, synthetic data).
-- Loaded by scripts/load_sqlite.py. The database file (data/clean/clinic.db) is rebuilt on every run.

DROP TABLE IF EXISTS appointments;
CREATE TABLE appointments (            -- cleaned data: one row per real appointment
  appointment_id        TEXT PRIMARY KEY,
  raw_row               INTEGER NOT NULL,  -- 0-based data row in data/raw/appointments_raw.csv
  patient_id            TEXT NOT NULL,
  provider_id           TEXT NOT NULL,
  provider_name         TEXT NOT NULL,
  appointment_type      TEXT NOT NULL,
  booking_channel       TEXT NOT NULL,     -- Phone, Online, In person, Unknown
  channel_imputed       INTEGER NOT NULL,  -- 1 = blank in source, set to Online because it came from the portal
  source_system         TEXT NOT NULL,
  booked_at             TEXT,              -- local time 'YYYY-MM-DD HH:MM'; NULL when unknown
  appt_start            TEXT NOT NULL,
  appt_end              TEXT NOT NULL,
  appt_date             TEXT NOT NULL,
  appt_month            TEXT NOT NULL,     -- 'YYYY-MM'
  day_of_week           TEXT NOT NULL,     -- Mon..Fri
  start_in_clinic_hours INTEGER NOT NULL,  -- 0 = time is outside clinic hours (data-entry error); excluded from fill rate
  duration_min          INTEGER NOT NULL,
  lead_time_days        INTEGER,           -- NULL when booked_at is unknown
  lead_time_band        TEXT NOT NULL,
  reminder_sent         TEXT NOT NULL,     -- Y, N, Unknown
  reminder_eligible     INTEGER NOT NULL,  -- 1 = booked 2+ days ahead, so a 24-hour reminder was possible
  status                TEXT NOT NULL CHECK (status IN ('Completed','No-show','Cancelled','Late cancel','Unknown')),
  status_note           TEXT,
  dq_flags              TEXT
);

DROP TABLE IF EXISTS appointments_raw;
CREATE TABLE appointments_raw (        -- the raw extract, all text, exactly as received (for data-quality practice)
  raw_row INTEGER PRIMARY KEY, appointment_id TEXT, patient_id TEXT, provider_name TEXT, appointment_type TEXT,
  booking_channel TEXT, source_system TEXT, booked_at TEXT, appt_start TEXT, appt_end TEXT, status TEXT, reminder_sent TEXT
);

DROP TABLE IF EXISTS providers;
CREATE TABLE providers (provider_id TEXT PRIMARY KEY, provider_name TEXT, role TEXT, working_weekdays TEXT);

DROP TABLE IF EXISTS provider_schedule;
CREATE TABLE provider_schedule (provider_id TEXT, weekday INTEGER, session_start TEXT, session_end TEXT); -- weekday 1 = Monday

DROP TABLE IF EXISTS clinic_closures;
CREATE TABLE clinic_closures (closure_date TEXT PRIMARY KEY, reason TEXT);

DROP TABLE IF EXISTS provider_time_off;
CREATE TABLE provider_time_off (provider_id TEXT, off_date TEXT);

DROP TABLE IF EXISTS appointment_types;
CREATE TABLE appointment_types (appointment_type TEXT PRIMARY KEY, standard_minutes INTEGER);
