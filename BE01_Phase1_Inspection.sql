-- BE-01 Phase 1 READ-ONLY Database Inspection Queries
-- Database: radiology_db (Local Development)
-- Environment: Development (localhost:5432)
-- Safety: SELECT-only statements, no data modification

-- ========================================
-- Query 1.2.1: Inspect Existing Machine Lock Requests
-- ========================================
SELECT 
    request_id AS "RequestId",
    machine_id AS "MachineId",
    machine_name AS "MachineName",
    status AS "Status",
    requested_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata' AS "RequestedDate_IST",
    requested_date AS "RequestedDate_UTC",
    requested_by AS "RequestedBy",
    reason AS "Reason",
    created_at AS "CreatedAt"
FROM machine_lock_requests
ORDER BY created_at DESC
LIMIT 20;

-- ========================================
-- Query 1.2.2: Machine ID Format Distribution
-- ========================================
SELECT 
    machine_id AS "MachineId_Format",
    COUNT(*) AS "Count",
    MAX(status) AS "Example_Status",
    MAX(created_at) AS "Latest_Request"
FROM machine_lock_requests
GROUP BY machine_id
ORDER BY COUNT(*) DESC;

-- ========================================
-- Query 1.2.3: Status Distribution (Case Sensitivity Check)
-- ========================================
SELECT 
    status AS "Status_Value",
    COUNT(*) AS "Count",
    MAX(machine_id) AS "Example_MachineId",
    MAX(requested_date) AS "Latest_Date"
FROM machine_lock_requests
GROUP BY status
ORDER BY COUNT(*) DESC;

-- ========================================
-- Query 1.2.4: Machines Table Inspection
-- ========================================
SELECT 
    id AS "MachineId",
    name AS "MachineName",
    modality AS "Modality",
    room AS "Room",
    status AS "Status"
FROM machines
WHERE id NOT LIKE '%DOP%'
ORDER BY modality, name;

-- ========================================
-- Query 1.2.5: Scan Protocols Inspection
-- ========================================
SELECT 
    id AS "ProtocolId",
    name AS "ProtocolName",
    modality AS "Modality",
    duration AS "Duration_Minutes"
FROM scan_protocols
ORDER BY modality, name
LIMIT 20;

-- ========================================
-- Query 1.3.1: Check Locks for Current Date (IST)
-- ========================================
WITH today_ist_bounds AS (
    SELECT 
        (CURRENT_DATE AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC') AS start_of_day_utc,
        ((CURRENT_DATE + INTERVAL '1 day') AT TIME ZONE 'Asia/Kolkata' AT TIME ZONE 'UTC') AS end_of_day_utc
)
SELECT 
    mlr.request_id AS "RequestId",
    mlr.machine_id AS "MachineId",
    mlr.status AS "Status",
    mlr.requested_date AS "RequestedDate_UTC",
    mlr.requested_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata' AS "RequestedDate_IST",
    mlr.reason AS "Reason",
    bounds.start_of_day_utc AS "Search_Start_UTC",
    bounds.end_of_day_utc AS "Search_End_UTC",
    CASE 
        WHEN mlr.requested_date >= bounds.start_of_day_utc 
         AND mlr.requested_date < bounds.end_of_day_utc 
        THEN 'WITHIN_TODAY' 
        ELSE 'OUTSIDE_TODAY' 
    END AS "Date_Match"
FROM machine_lock_requests mlr
CROSS JOIN today_ist_bounds bounds
WHERE mlr.status ILIKE '%approved%'
ORDER BY mlr.requested_date DESC
LIMIT 10;

-- ========================================
-- Query 1.3.2: Find Suitable Future Test Dates
-- ========================================
WITH future_dates AS (
    SELECT 
        DATE(requested_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') AS lock_date_ist
    FROM machine_lock_requests
    WHERE LOWER(status) = 'approved'
      AND requested_date >= CURRENT_DATE AT TIME ZONE 'UTC'
    GROUP BY lock_date_ist
    ORDER BY lock_date_ist
    LIMIT 10
)
SELECT 
    fd.lock_date_ist AS "Test_Date_IST",
    COUNT(mlr.request_id) AS "Lock_Count",
    STRING_AGG(DISTINCT mlr.machine_id, ', ') AS "Locked_Machines",
    STRING_AGG(DISTINCT mlr.status, ', ') AS "Status_Values"
FROM future_dates fd
JOIN machine_lock_requests mlr 
  ON DATE(mlr.requested_date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') = fd.lock_date_ist
WHERE LOWER(mlr.status) = 'approved'
GROUP BY fd.lock_date_ist
ORDER BY fd.lock_date_ist;

-- ========================================
-- Query 1.3.3: Count Total Records (Validation)
-- ========================================
SELECT 
    (SELECT COUNT(*) FROM machine_lock_requests) AS "Total_Lock_Requests",
    (SELECT COUNT(*) FROM machine_lock_requests WHERE LOWER(status) = 'approved') AS "Approved_Locks",
    (SELECT COUNT(*) FROM machines WHERE id NOT LIKE '%DOP%') AS "Available_Machines",
    (SELECT COUNT(*) FROM scan_protocols) AS "Available_Protocols",
    (SELECT COUNT(*) FROM patients WHERE mobile LIKE '9999999%' OR name LIKE '[TEST]%') AS "Existing_Test_Patients",
    (SELECT COUNT(*) FROM tokens t JOIN patients p ON t.patient_id = p.id WHERE p.mobile LIKE '9999999%' OR p.name LIKE '[TEST]%') AS "Existing_Test_Tokens";
