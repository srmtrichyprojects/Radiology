-- ============================================
-- Backfill Preview Query
-- Purpose: Preview which Machine.Doctor assignments will be backfilled
-- Run this BEFORE executing the migration to verify results
-- ============================================

-- Query 1: Machines that WILL be backfilled (unambiguous match)
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    u."Id" AS user_id,
    u."Name" AS matched_user_name,
    u."Role" AS user_role,
    u."IsActive" AS user_active,
    'WILL BACKFILL' AS status
FROM machines m
INNER JOIN (
    SELECT "Id", "Name", "Role", "IsActive", LOWER(TRIM("Name")) AS normalized_name
    FROM users
    WHERE "IsActive" = true
      AND "Role" IN ('Radiologist', 'HOD')
    GROUP BY "Id", "Name", "Role", "IsActive", LOWER(TRIM("Name"))
    HAVING COUNT(*) = 1
) u ON LOWER(TRIM(m."Doctor")) = u.normalized_name
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
ORDER BY m."Id";

-- Query 2: Machines that will be SKIPPED (no match)
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    'NO MATCHING USER' AS skip_reason
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND NOT EXISTS (
      SELECT 1 
      FROM users u 
      WHERE LOWER(TRIM(u."Name")) = LOWER(TRIM(m."Doctor"))
        AND u."IsActive" = true
        AND u."Role" IN ('Radiologist', 'HOD')
  )
ORDER BY m."Id";

-- Query 3: Machines that will be SKIPPED (ambiguous - multiple users with same name)
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    COUNT(u."Id") AS matching_user_count,
    'AMBIGUOUS (MULTIPLE USERS)' AS skip_reason
FROM machines m
INNER JOIN users u ON LOWER(TRIM(u."Name")) = LOWER(TRIM(m."Doctor"))
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND u."IsActive" = true
  AND u."Role" IN ('Radiologist', 'HOD')
GROUP BY m."Id", m."Name", m."Doctor"
HAVING COUNT(u."Id") > 1
ORDER BY m."Id";

-- Query 4: Machines with NULL or empty Doctor (no action needed)
SELECT 
    m."Id" AS machine_id,
    m."Name" AS machine_name,
    m."Doctor" AS legacy_doctor_name,
    'NULL OR EMPTY' AS skip_reason
FROM machines m
WHERE m."Doctor" IS NULL OR TRIM(m."Doctor") = ''
ORDER BY m."Id";

-- Query 5: Summary counts
SELECT 
    'Total Machines' AS category,
    COUNT(*) AS count
FROM machines
UNION ALL
SELECT 
    'Machines with Doctor assigned',
    COUNT(*)
FROM machines
WHERE "Doctor" IS NOT NULL AND TRIM("Doctor") != ''
UNION ALL
SELECT 
    'Will be backfilled (unambiguous match)',
    COUNT(*)
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND EXISTS (
      SELECT 1 
      FROM (
          SELECT "Id", LOWER(TRIM("Name")) AS normalized_name
          FROM users
          WHERE "IsActive" = true
            AND "Role" IN ('Radiologist', 'HOD')
          GROUP BY "Id", LOWER(TRIM("Name"))
          HAVING COUNT(*) = 1
      ) u WHERE u.normalized_name = LOWER(TRIM(m."Doctor"))
  )
UNION ALL
SELECT 
    'Will be skipped (no match or ambiguous)',
    COUNT(*)
FROM machines m
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
  AND NOT EXISTS (
      SELECT 1 
      FROM (
          SELECT "Id", LOWER(TRIM("Name")) AS normalized_name
          FROM users
          WHERE "IsActive" = true
            AND "Role" IN ('Radiologist', 'HOD')
          GROUP BY "Id", LOWER(TRIM("Name"))
          HAVING COUNT(*) = 1
      ) u WHERE u.normalized_name = LOWER(TRIM(m."Doctor"))
  );

-- ============================================
-- Instructions:
-- 1. Run these queries BEFORE executing the migration
-- 2. Review Query 1 to verify correct backfill matches
-- 3. Review Queries 2-3 to understand what will be skipped
-- 4. Review Query 5 for summary statistics
-- 5. Manually verify ambiguous cases and add them after migration if needed
-- ============================================
