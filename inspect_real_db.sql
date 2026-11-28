-- 1. Patients registered today vs total patients
SELECT COUNT(*) AS total_patients FROM patients;
SELECT COUNT(*) AS patients_created_today FROM patients WHERE DATE("CreatedAt" AT TIME ZONE 'UTC') = CURRENT_DATE;
SELECT "Id", "Name", "Uhid", "CreatedAt" FROM patients ORDER BY "Id";

-- 2. Rooms and their real statuses
SELECT "Id", "Name", "Modality", "Status", "Radiologist", "RadiologistId" FROM rooms ORDER BY "Id";

-- 3. Machines and their real statuses
SELECT "Id", "Name", "Modality", "Room", "Status", "AssignedRoomId" FROM machines ORDER BY "Id";

-- 4. Users with role Radiologist
SELECT "Id", "Name", "Role", "IsActive", "AssignedRoom" FROM users WHERE "Role" = 'Radiologist';

-- 5. Tokens by status and priority
SELECT "Status", "Priority", COUNT(*) FROM tokens GROUP BY "Status", "Priority";
SELECT "Id", "TokenNumber", "PatientId", "Priority", "Status", "SequenceDate", "CreatedAt" FROM tokens ORDER BY "Id";
