-- id: V11
-- title: Slot open/closed flags match the appointments (booked = closed; no booking = open)
-- why: A closed slot with no booking is lost capacity (the same harm as Project 01's defect D1). An open slot with a booking invites a double-booking.
-- expect: no rows
SELECT s.id AS slot_id, s.is_open,
       (SELECT count(*) FROM main.appointments a WHERE a.slot_id = s.id AND a.status = 'booked') AS booked,
       CASE WHEN s.is_open = 1 THEN 'open but booked' ELSE 'closed but not booked' END AS problem
FROM main.slots s
WHERE (s.is_open = 1 AND EXISTS (SELECT 1 FROM main.appointments a WHERE a.slot_id = s.id AND a.status = 'booked'))
   OR (s.is_open = 0 AND NOT EXISTS (SELECT 1 FROM main.appointments a WHERE a.slot_id = s.id AND a.status = 'booked'));
