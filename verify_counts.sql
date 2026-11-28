SELECT 
  (SELECT COUNT(DISTINCT "PatientId") FROM tokens WHERE "SequenceDate" = '2026-11-27') AS patients_today,
  (SELECT COUNT(*) FROM rooms WHERE "Status" != 'locked' AND "Status" != 'maintenance' AND "RadiologistId" IS NOT NULL) AS active_rooms,
  (SELECT COUNT(*) FROM machines WHERE "Status" = 'active') AS active_machines,
  (SELECT COUNT(DISTINCT "RadiologistId") FROM rooms WHERE "Status" != 'locked' AND "Status" != 'maintenance' AND "RadiologistId" IS NOT NULL) AS active_radiologists,
  (SELECT COUNT(*) FROM tokens WHERE "Priority" = 'P1' AND "Status" IN ('waiting', 'called', 'active')) AS emergency_cases,
  (SELECT COUNT(*) FROM tokens WHERE "Status" = 'waiting') AS patients_waiting;
