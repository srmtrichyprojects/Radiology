-- ============================================
-- Migration: AddMachineStaffAssignments
-- Purpose: Create normalized junction table for machine staff assignments
-- Date: 2026-12-02
-- ============================================

-- Step 1: Create machine_staff_assignments table
CREATE TABLE machine_staff_assignments (
    "Id" SERIAL PRIMARY KEY,
    "MachineId" VARCHAR(50) NOT NULL,
    "UserId" INTEGER NOT NULL,
    "Role" VARCHAR(50) NOT NULL,
    "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
    "AssignedBy" VARCHAR(255) NULL,
    "CreatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
    "UpdatedAt" TIMESTAMP WITH TIME ZONE NULL,
    
    -- Foreign key constraints with CASCADE delete
    CONSTRAINT "FK_machine_staff_assignments_machines_MachineId" 
        FOREIGN KEY ("MachineId") REFERENCES machines("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_machine_staff_assignments_users_UserId" 
        FOREIGN KEY ("UserId") REFERENCES users("Id") ON DELETE CASCADE
);

-- Step 2: Create UNIQUE constraint on (MachineId, Role)
-- Ensures only one staff member per role per machine
CREATE UNIQUE INDEX "UQ_MachineStaffAssignments_Machine_Role" 
    ON machine_staff_assignments ("MachineId", "Role");

-- Step 3: Create indexes for query optimization
CREATE INDEX "IX_MachineStaffAssignments_MachineId" 
    ON machine_staff_assignments ("MachineId");

CREATE INDEX "IX_MachineStaffAssignments_UserId" 
    ON machine_staff_assignments ("UserId");

CREATE INDEX "IX_MachineStaffAssignments_Role" 
    ON machine_staff_assignments ("Role");

-- Step 4: Backfill existing Machine.Doctor assignments
-- Only backfills unambiguous Radiologist name matches
-- Skips: null, empty, no match, or ambiguous (multiple users with same name)
INSERT INTO machine_staff_assignments ("MachineId", "UserId", "Role", "AssignedAt", "CreatedAt")
SELECT 
    m."Id" AS "MachineId",
    u."Id" AS "UserId",
    'Radiologist' AS "Role",
    NOW() AS "AssignedAt",
    NOW() AS "CreatedAt"
FROM machines m
INNER JOIN (
    -- Subquery: Only users with unique names (prevents ambiguous matches)
    SELECT "Id", LOWER(TRIM("Name")) AS normalized_name
    FROM users
    WHERE "IsActive" = true
      AND "Role" IN ('Radiologist', 'HOD')
    GROUP BY "Id", LOWER(TRIM("Name"))
    HAVING COUNT(*) = 1
) u ON LOWER(TRIM(m."Doctor")) = u.normalized_name
WHERE m."Doctor" IS NOT NULL 
  AND TRIM(m."Doctor") != ''
ON CONFLICT ("MachineId", "Role") DO NOTHING;

-- ============================================
-- Rollback SQL (if needed)
-- ============================================
-- DROP TABLE machine_staff_assignments;
