-- ============================================================================
-- CORRECTED NEON PRODUCTION DEFERRED FEATURES
-- ============================================================================
-- Purpose: Add non-critical features to production when ready
-- Scope: PasswordResetTokens + Machine Staff Assignments
-- Safety: Idempotent, transactional, preserves all existing data
-- DO NOT EXECUTE without DBA review and business approval
-- ============================================================================
-- CRITICAL CORRECTIONS FROM ORIGINAL:
-- 1. PasswordResetToken: TokenHash VARCHAR(256), not Token TEXT
-- 2. PasswordResetToken: Added UsedAt column (missing from original)
-- 3. PasswordResetToken: Correct indexes matching DbContext
-- 4. MachineStaffAssignment: MachineId VARCHAR(50), not TEXT
-- 5. MachineStaffAssignment: AssignedBy VARCHAR(255), not TEXT
-- 6. MachineStaffAssignment: Added CreatedAt and UpdatedAt columns
-- 7. MachineStaffAssignment: Added missing Role index
-- ============================================================================
-- NOTE: These features are NOT required to fix current production errors
-- Apply only after:
-- 1. CORRECTED_NEON_IMMEDIATE_FIX.sql successfully applied
-- 2. Business confirms password reset feature is ready
-- 3. Business confirms machine staff assignment feature is ready
-- ============================================================================

BEGIN;

-- ============================================================================
-- SECTION 1: CREATE PasswordResetTokens TABLE
-- ============================================================================
-- Source: DbContext OnModelCreating lines 60-72, Entity definition
-- Status: NOT PRESENT IN ANY MIGRATION FILE
-- Warning: This table exists in DbContext but was never migrated
-- ============================================================================

DO $$
BEGIN
    -- Create table if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'PasswordResetTokens'
    ) THEN
        CREATE TABLE "PasswordResetTokens" (
            "Id" SERIAL PRIMARY KEY,
            "UserId" INTEGER NOT NULL,
            "TokenHash" VARCHAR(256) NOT NULL,  -- ✅ Correct: TokenHash not Token, with length limit
            "ExpiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "IsUsed" BOOLEAN NOT NULL DEFAULT FALSE,
            "CreatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
            "UsedAt" TIMESTAMP WITH TIME ZONE NULL  -- ✅ Added: Missing from original
        );
        RAISE NOTICE 'Created table PasswordResetTokens';
    ELSE
        RAISE NOTICE 'Table PasswordResetTokens already exists';
    END IF;

    -- Verify/create foreign key to users
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_PasswordResetTokens_users_UserId'
        AND table_name = 'PasswordResetTokens'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
            ALTER TABLE "PasswordResetTokens"
            ADD CONSTRAINT "FK_PasswordResetTokens_users_UserId"
            FOREIGN KEY ("UserId")
            REFERENCES users("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint PasswordResetTokens -> users';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: PasswordResetTokens table missing';
        END IF;
    END IF;

    -- Verify/create index on TokenHash
    -- ✅ Correct: Per DbContext: entity.HasIndex(e => e.TokenHash)
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'PasswordResetTokens'
        AND indexname = 'IX_PasswordResetTokens_TokenHash'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
            CREATE INDEX "IX_PasswordResetTokens_TokenHash"
            ON "PasswordResetTokens" ("TokenHash");
            RAISE NOTICE 'Created index IX_PasswordResetTokens_TokenHash';
        ELSE
            RAISE EXCEPTION 'Cannot create index: PasswordResetTokens table missing';
        END IF;
    END IF;

    -- Verify/create composite index on UserId + ExpiresAt
    -- ✅ Correct: Per DbContext: entity.HasIndex(e => new { e.UserId, e.ExpiresAt })
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'PasswordResetTokens'
        AND indexname = 'IX_PasswordResetTokens_UserId_ExpiresAt'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
            CREATE INDEX "IX_PasswordResetTokens_UserId_ExpiresAt"
            ON "PasswordResetTokens" ("UserId", "ExpiresAt");
            RAISE NOTICE 'Created composite index IX_PasswordResetTokens_UserId_ExpiresAt';
        ELSE
            RAISE EXCEPTION 'Cannot create index: PasswordResetTokens table missing';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- SECTION 2: CREATE machine_staff_assignments TABLE
-- ============================================================================
-- Source: 20261202140654_AddMachineStaffAssignments.cs
-- Dependencies: machines(Id VARCHAR(50)), users(Id INTEGER)
-- CRITICAL: MachineId is VARCHAR(50) to match machines.Id
-- ============================================================================

DO $$
BEGIN
    -- Create table if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'machine_staff_assignments'
    ) THEN
        CREATE TABLE machine_staff_assignments (
            "Id" SERIAL PRIMARY KEY,
            "MachineId" VARCHAR(50) NOT NULL,  -- ✅ Correct: VARCHAR(50) matches machines.Id
            "UserId" INTEGER NOT NULL,
            "Role" VARCHAR(50) NOT NULL,  -- ✅ Correct: Per EF migration maxLength=50
            "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "AssignedBy" VARCHAR(255) NULL,  -- ✅ Correct: Per EF migration maxLength=255
            "CreatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),  -- ✅ Added: Missing from original
            "UpdatedAt" TIMESTAMP WITH TIME ZONE NULL  -- ✅ Added: Missing from original
        );
        RAISE NOTICE 'Created table machine_staff_assignments';
    ELSE
        RAISE NOTICE 'Table machine_staff_assignments already exists';
    END IF;

    -- Verify/create foreign key to machines
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_machine_staff_assignments_machines_MachineId'
        AND table_name = 'machine_staff_assignments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            ALTER TABLE machine_staff_assignments
            ADD CONSTRAINT "FK_machine_staff_assignments_machines_MachineId"
            FOREIGN KEY ("MachineId")
            REFERENCES machines("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint machine_staff_assignments -> machines';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create foreign key to users (UserId)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_machine_staff_assignments_users_UserId'
        AND table_name = 'machine_staff_assignments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            ALTER TABLE machine_staff_assignments
            ADD CONSTRAINT "FK_machine_staff_assignments_users_UserId"
            FOREIGN KEY ("UserId")
            REFERENCES users("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint machine_staff_assignments -> users (UserId)';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create unique constraint on MachineId + Role
    -- ✅ Correct: Per DbContext and EF migration - ensures one staff per role per machine
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'UQ_MachineStaffAssignments_Machine_Role'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE UNIQUE INDEX "UQ_MachineStaffAssignments_Machine_Role"
            ON machine_staff_assignments ("MachineId", "Role");
            RAISE NOTICE 'Created unique index UQ_MachineStaffAssignments_Machine_Role';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on MachineId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_MachineStaffAssignments_MachineId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_MachineStaffAssignments_MachineId"
            ON machine_staff_assignments ("MachineId");
            RAISE NOTICE 'Created index IX_MachineStaffAssignments_MachineId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on UserId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_MachineStaffAssignments_UserId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_MachineStaffAssignments_UserId"
            ON machine_staff_assignments ("UserId");
            RAISE NOTICE 'Created index IX_MachineStaffAssignments_UserId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on Role
    -- ✅ Correct: Per EF migration - for query optimization
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_MachineStaffAssignments_Role'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_MachineStaffAssignments_Role"
            ON machine_staff_assignments ("Role");
            RAISE NOTICE 'Created index IX_MachineStaffAssignments_Role';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- SECTION 3: VERIFICATION
-- ============================================================================
-- Verify all expected schema objects exist before committing
-- Any failure will abort the transaction
-- ============================================================================

DO $$
DECLARE
    missing_objects TEXT := '';
BEGIN
    -- Verify PasswordResetTokens table
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
        missing_objects := missing_objects || '- Table: PasswordResetTokens' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens' AND column_name = 'TokenHash') THEN
        missing_objects := missing_objects || '- Column: PasswordResetTokens.TokenHash' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens' AND column_name = 'UsedAt') THEN
        missing_objects := missing_objects || '- Column: PasswordResetTokens.UsedAt' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_PasswordResetTokens_users_UserId') THEN
        missing_objects := missing_objects || '- FK: PasswordResetTokens -> users' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'PasswordResetTokens' AND indexname = 'IX_PasswordResetTokens_TokenHash') THEN
        missing_objects := missing_objects || '- Index: IX_PasswordResetTokens_TokenHash' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'PasswordResetTokens' AND indexname = 'IX_PasswordResetTokens_UserId_ExpiresAt') THEN
        missing_objects := missing_objects || '- Index: IX_PasswordResetTokens_UserId_ExpiresAt' || E'\n';
    END IF;

    -- Verify machine_staff_assignments table
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
        missing_objects := missing_objects || '- Table: machine_staff_assignments' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments' AND column_name = 'CreatedAt') THEN
        missing_objects := missing_objects || '- Column: machine_staff_assignments.CreatedAt' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments' AND column_name = 'UpdatedAt') THEN
        missing_objects := missing_objects || '- Column: machine_staff_assignments.UpdatedAt' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_machine_staff_assignments_machines_MachineId') THEN
        missing_objects := missing_objects || '- FK: machine_staff_assignments -> machines' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_machine_staff_assignments_users_UserId') THEN
        missing_objects := missing_objects || '- FK: machine_staff_assignments -> users (UserId)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'UQ_MachineStaffAssignments_Machine_Role') THEN
        missing_objects := missing_objects || '- Index: UQ_MachineStaffAssignments_Machine_Role' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_MachineStaffAssignments_MachineId') THEN
        missing_objects := missing_objects || '- Index: IX_MachineStaffAssignments_MachineId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_MachineStaffAssignments_UserId') THEN
        missing_objects := missing_objects || '- Index: IX_MachineStaffAssignments_UserId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_MachineStaffAssignments_Role') THEN
        missing_objects := missing_objects || '- Index: IX_MachineStaffAssignments_Role' || E'\n';
    END IF;

    -- Raise exception if any objects missing
    IF missing_objects <> '' THEN
        RAISE EXCEPTION E'VERIFICATION FAILED - Missing schema objects:\n%\nTransaction will be rolled back.', missing_objects;
    END IF;

    RAISE NOTICE 'VERIFICATION PASSED - All deferred feature schema objects created successfully';
END $$;

COMMIT;

-- ============================================================================
-- EXECUTION COMPLETE
-- ============================================================================
-- Next steps:
-- 1. Test password reset functionality in staging environment
-- 2. Test machine staff assignment functionality in staging environment
-- 3. Update migration history appropriately
-- 4. Monitor application logs for related errors
-- ============================================================================
