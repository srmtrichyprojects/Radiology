SELECT 
  (SELECT COUNT(*) FROM patients WHERE DATE("CreatedAt" AT TIME ZONE 'UTC') = CURRENT_DATE) AS patients_registered_today_utc,
  (SELECT COUNT(*) FROM patients WHERE DATE("CreatedAt" AT TIME ZONE 'Asia/Kolkata') = CURRENT_DATE) AS patients_registered_today_local,
  (SELECT COUNT(*) FROM rooms WHERE "Status" IN ('available', 'occupied') AND "Status" != 'locked' AND "Status" != 'maintenance') AS active_rooms,
  (SELECT COUNT(*) FROM machines WHERE "Status" IN ('active', 'available') AND "Status" != 'locked' AND "Status" != 'maintenance') AS active_machines,
  (SELECT COUNT(*) FROM users WHERE "Role" = 'Radiologist' AND "IsActive" = true) AS active_radiologists,
  (SELECT COUNT(*) FROM tokens WHERE "Priority" = 'P1' AND "Status" IN ('waiting', 'called', 'active')) AS emergency_cases,
  (SELECT COUNT(*) FROM tokens WHERE "Status" = 'waiting') AS patients_waiting;
