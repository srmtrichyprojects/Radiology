-- ============================================================================
-- NEON PRODUCTION DEFERRED FEATURES
-- ============================================================================
-- Purpose: Add non-critical features to production when ready
-- Scope: PasswordResetTokens + Machine Staff Assignments
-- Safety: Idempotent, transactional, preserves all existing data
-- DO NOT EXECUTE without DBA review and business approval
-- ============================================================================
-- NOTE: These features are NOT required to fix current production errors
-- Apply only after:
-- 1. NEON_IMMEDIATE_FIX.sql successfully applied
-- 2. Business confirms password reset feature is ready
-- 3. Business confirms machine staff assignment feature is ready
-- ============================================================================

BEGIN;

-- ============================================================================
-- SECTION 1: CREATE PasswordResetTokens TABLE
-- ============================================================================
-- Source: DbContext OnModelCreating lines 60-72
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
            "Token" TEXT NOT NULL,
            "CreatedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "ExpiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "IsUsed" BOOLEAN NOT NULL DEFAULT FALSE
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

    -- Verify/create index on UserId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'PasswordResetTokens'
        AND indexname = 'IX_PasswordResetTokens_UserId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
            CREATE INDEX "IX_PasswordResetTokens_UserId"
            ON "PasswordResetTokens" ("UserId");
            RAISE NOTICE 'Created index IX_PasswordResetTokens_UserId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: PasswordResetTokens table missing';
        END IF;
    END IF;

    -- Verify/create unique index on Token
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'PasswordResetTokens'
        AND indexname = 'IX_PasswordResetTokens_Token'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'PasswordResetTokens') THEN
            CREATE UNIQUE INDEX "IX_PasswordResetTokens_Token"
            ON "PasswordResetTokens" ("Token");
            RAISE NOTICE 'Created unique index IX_PasswordResetTokens_Token';
        ELSE
            RAISE EXCEPTION 'Cannot create index: PasswordResetTokens table missing';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- SECTION 2: CREATE machine_staff_assignments TABLE
-- ============================================================================
-- Source: 20261202140654_AddMachineStaffAssignments.cs
-- Dependencies: machines(Id), users(Id)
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
            "MachineId" INTEGER NOT NULL,
            "UserId" INTEGER NOT NULL,
            "Role" TEXT NOT NULL,
            "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
            "AssignedBy" INTEGER NULL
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

    -- Verify/create foreign key to users (AssignedBy)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_machine_staff_assignments_users_AssignedBy'
        AND table_name = 'machine_staff_assignments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            ALTER TABLE machine_staff_assignments
            ADD CONSTRAINT "FK_machine_staff_assignments_users_AssignedBy"
            FOREIGN KEY ("AssignedBy")
            REFERENCES users("Id")
            ON DELETE RESTRICT;
            RAISE NOTICE 'Added FK constraint machine_staff_assignments -> users (AssignedBy)';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on MachineId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_machine_staff_assignments_MachineId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_machine_staff_assignments_MachineId"
            ON machine_staff_assignments ("MachineId");
            RAISE NOTICE 'Created index IX_machine_staff_assignments_MachineId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on UserId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_machine_staff_assignments_UserId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_machine_staff_assignments_UserId"
            ON machine_staff_assignments ("UserId");
            RAISE NOTICE 'Created index IX_machine_staff_assignments_UserId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: machine_staff_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on AssignedBy
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'machine_staff_assignments'
        AND indexname = 'IX_machine_staff_assignments_AssignedBy'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
            CREATE INDEX "IX_machine_staff_assignments_AssignedBy"
            ON machine_staff_assignments ("AssignedBy");
            RAISE NOTICE 'Created index IX_machine_staff_assignments_AssignedBy';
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
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_PasswordResetTokens_users_UserId') THEN
        missing_objects := missing_objects || '- FK: PasswordResetTokens -> users' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'PasswordResetTokens' AND indexname = 'IX_PasswordResetTokens_UserId') THEN
        missing_objects := missing_objects || '- Index: IX_PasswordResetTokens_UserId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'PasswordResetTokens' AND indexname = 'IX_PasswordResetTokens_Token') THEN
        missing_objects := missing_objects || '- Index: IX_PasswordResetTokens_Token' || E'\n';
    END IF;

    -- Verify machine_staff_assignments table
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'machine_staff_assignments') THEN
        missing_objects := missing_objects || '- Table: machine_staff_assignments' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_machine_staff_assignments_machines_MachineId') THEN
        missing_objects := missing_objects || '- FK: machine_staff_assignments -> machines' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_machine_staff_assignments_users_UserId') THEN
        missing_objects := missing_objects || '- FK: machine_staff_assignments -> users (UserId)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_machine_staff_assignments_users_AssignedBy') THEN
        missing_objects := missing_objects || '- FK: machine_staff_assignments -> users (AssignedBy)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_machine_staff_assignments_MachineId') THEN
        missing_objects := missing_objects || '- Index: IX_machine_staff_assignments_MachineId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_machine_staff_assignments_UserId') THEN
        missing_objects := missing_objects || '- Index: IX_machine_staff_assignments_UserId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'machine_staff_assignments' AND indexname = 'IX_machine_staff_assignments_AssignedBy') THEN
        missing_objects := missing_objects || '- Index: IX_machine_staff_assignments_AssignedBy' || E'\n';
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
