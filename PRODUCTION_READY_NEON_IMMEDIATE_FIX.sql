-- ============================================================================
-- PRODUCTION-READY NEON IMMEDIATE FIX (ENHANCED SAFETY)
-- ============================================================================
-- Purpose: Fix critical SQLSTATE 42703 errors in production
-- Scope: Expert Discussion Phase 2 + Token Break Adjustments
-- Safety: Enhanced verification, partial-state detection, transactional
-- DO NOT EXECUTE without DBA review and NEON_TYPE_VERIFICATION.sql passing
-- ============================================================================
-- CRITICAL SAFETY FEATURES:
-- 1. Verifies primary key types BEFORE creating foreign keys
-- 2. Detects partial table states (table exists but incomplete)
-- 3. Verifies FK by source, target, column, and delete behavior
-- 4. Uses exact EF-generated constraint/index names
-- 5. Aborts if schema differs from expectations
-- 6. Additive only - no destructive operations
-- ============================================================================
-- MANDATORY PREREQUISITE:
-- 1. Run NEON_TYPE_VERIFICATION.sql first
-- 2. Confirm: consultation_requests.Id = TEXT
-- 3. Confirm: tokens.Id = TEXT
-- 4. Confirm: users.Id = INTEGER
-- 5. Confirm: BreakLogs.Id = INTEGER
-- 6. Have backup verified
-- ============================================================================

BEGIN;

-- ============================================================================
-- SAFETY CHECK 0: VERIFY REFERENCED PRIMARY KEY TYPES
-- ============================================================================
-- Abort immediately if primary key types don't match expectations
-- This prevents foreign key type mismatch errors
-- ============================================================================

DO $$
DECLARE
    consultation_id_type TEXT;
    tokens_id_type TEXT;
    users_id_type TEXT;
    breaklogs_id_type TEXT;
    type_errors TEXT := '';
BEGIN
    -- Check consultation_requests.Id type
    SELECT data_type INTO consultation_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'consultation_requests'
    AND column_name = 'Id';
    
    IF consultation_id_type IS NULL THEN
        type_errors := type_errors || '- Table consultation_requests does not exist' || E'\n';
    ELSIF consultation_id_type != 'text' THEN
        type_errors := type_errors || '- consultation_requests.Id is ' || consultation_id_type || ' (expected: text)' || E'\n';
    END IF;

    -- Check tokens.Id type
    SELECT data_type INTO tokens_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'tokens'
    AND column_name = 'Id';
    
    IF tokens_id_type IS NULL THEN
        type_errors := type_errors || '- Table tokens does not exist' || E'\n';
    ELSIF tokens_id_type != 'text' THEN
        type_errors := type_errors || '- tokens.Id is ' || tokens_id_type || ' (expected: text)' || E'\n';
    END IF;

    -- Check users.Id type
    SELECT data_type INTO users_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'users'
    AND column_name = 'Id';
    
    IF users_id_type IS NULL THEN
        type_errors := type_errors || '- Table users does not exist' || E'\n';
    ELSIF users_id_type != 'integer' THEN
        type_errors := type_errors || '- users.Id is ' || users_id_type || ' (expected: integer)' || E'\n';
    END IF;

    -- Check BreakLogs.Id type
    SELECT data_type INTO breaklogs_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'BreakLogs'
    AND column_name = 'Id';
    
    IF breaklogs_id_type IS NULL THEN
        type_errors := type_errors || '- Table BreakLogs does not exist' || E'\n';
    ELSIF breaklogs_id_type != 'integer' THEN
        type_errors := type_errors || '- BreakLogs.Id is ' || breaklogs_id_type || ' (expected: integer)' || E'\n';
    END IF;

    -- Abort if any type mismatches
    IF type_errors != '' THEN
        RAISE EXCEPTION E'PRIMARY KEY TYPE VERIFICATION FAILED:\n%\nRun NEON_TYPE_VERIFICATION.sql to diagnose.\nTransaction aborted.', type_errors;
    END IF;

    RAISE NOTICE 'PRIMARY KEY TYPE VERIFICATION PASSED';
END $$;

-- ============================================================================
-- SECTION 1: ADD MISSING COLUMNS TO consultation_requests
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- Exact EF column definitions with type, nullability
-- ============================================================================

DO $$
DECLARE
    existing_columns TEXT[];
    expected_columns TEXT[] := ARRAY['DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt'];
    missing_column TEXT;
    col_type TEXT;
    col_nullable TEXT;
    type_mismatch TEXT := '';
BEGIN
    -- Verify table exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
    ) THEN
        RAISE EXCEPTION 'Table consultation_requests does not exist. Cannot proceed.';
    END IF;

    -- Process each expected column
    FOREACH missing_column IN ARRAY expected_columns
    LOOP
        -- Check if column exists
        SELECT data_type, is_nullable INTO col_type, col_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'consultation_requests'
        AND column_name = missing_column;

        IF col_type IS NULL THEN
            -- Column missing - add it
            CASE missing_column
                WHEN 'DutyCoverCategory' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "DutyCoverCategory" TEXT NULL;
                    RAISE NOTICE 'Added column DutyCoverCategory (TEXT NULL)';
                WHEN 'DutyCoverPersonId' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "DutyCoverPersonId" INTEGER NULL;
                    RAISE NOTICE 'Added column DutyCoverPersonId (INTEGER NULL)';
                WHEN 'EndedAt' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "EndedAt" TIMESTAMP WITH TIME ZONE NULL;
                    RAISE NOTICE 'Added column EndedAt (TIMESTAMPTZ NULL)';
                WHEN 'RequestedDurationMinutes' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "RequestedDurationMinutes" INTEGER NULL;
                    RAISE NOTICE 'Added column RequestedDurationMinutes (INTEGER NULL)';
                WHEN 'StartedAt' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "StartedAt" TIMESTAMP WITH TIME ZONE NULL;
                    RAISE NOTICE 'Added column StartedAt (TIMESTAMPTZ NULL)';
            END CASE;
        ELSE
            -- Column exists - verify type and nullability
            CASE missing_column
                WHEN 'DutyCoverCategory' THEN
                    IF col_type != 'text' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- DutyCoverCategory: found ' || col_type || ' ' || col_nullable || ', expected TEXT NULL' || E'\n';
                    ELSE
                        RAISE NOTICE 'Column DutyCoverCategory already exists (TEXT NULL) ✓';
                    END IF;
                WHEN 'DutyCoverPersonId' THEN
                    IF col_type != 'integer' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- DutyCoverPersonId: found ' || col_type || ' ' || col_nullable || ', expected INTEGER NULL' || E'\n';
                    ELSE
                        RAISE NOTICE 'Column DutyCoverPersonId already exists (INTEGER NULL) ✓';
                    END IF;
                WHEN 'EndedAt' THEN
                    IF col_type != 'timestamp with time zone' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- EndedAt: found ' || col_type || ' ' || col_nullable || ', expected TIMESTAMPTZ NULL' || E'\n';
                    ELSE
                        RAISE NOTICE 'Column EndedAt already exists (TIMESTAMPTZ NULL) ✓';
                    END IF;
                WHEN 'RequestedDurationMinutes' THEN
                    IF col_type != 'integer' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- RequestedDurationMinutes: found ' || col_type || ' ' || col_nullable || ', expected INTEGER NULL' || E'\n';
                    ELSE
                        RAISE NOTICE 'Column RequestedDurationMinutes already exists (INTEGER NULL) ✓';
                    END IF;
                WHEN 'StartedAt' THEN
                    IF col_type != 'timestamp with time zone' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- StartedAt: found ' || col_type || ' ' || col_nullable || ', expected TIMESTAMPTZ NULL' || E'\n';
                    ELSE
                        RAISE NOTICE 'Column StartedAt already exists (TIMESTAMPTZ NULL) ✓';
                    END IF;
            END CASE;
        END IF;
    END LOOP;

    -- Abort if any type mismatches
    IF type_mismatch != '' THEN
        RAISE EXCEPTION E'COLUMN TYPE MISMATCH in consultation_requests:\n%\nManual intervention required. Transaction aborted.', type_mismatch;
    END IF;

    RAISE NOTICE 'consultation_requests: All 5 Phase 2 columns verified ✓';
END $$;

-- ============================================================================
-- SECTION 2: CREATE active_discussion_assignments TABLE
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- Exact EF table structure with comprehensive verification
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    fk_exists BOOLEAN;
    fk_definition RECORD;
    idx_exists BOOLEAN;
BEGIN
    -- Check if table exists
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
    ) INTO table_exists;

    IF NOT table_exists THEN
        -- Table doesn't exist - create it
        CREATE TABLE active_discussion_assignments (
            "Id" SERIAL PRIMARY KEY,
            "ConsultationRequestId" TEXT NOT NULL,
            "UserId" INTEGER NOT NULL,
            "Role" TEXT NOT NULL,
            "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE 'Created table active_discussion_assignments';
    ELSE
        -- Table exists - verify structure
        RAISE NOTICE 'Table active_discussion_assignments already exists - verifying structure...';
        
        -- Verify all expected columns exist with correct types
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Id' AND data_type = 'integer'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: Id (expected INTEGER serial)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'ConsultationRequestId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: ConsultationRequestId (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'UserId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: UserId (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Role' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: Role (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'AssignedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: AssignedAt (expected TIMESTAMPTZ NOT NULL)' || E'\n';
        END IF;

        IF partial_state != '' THEN
            RAISE EXCEPTION E'PARTIAL TABLE STATE DETECTED: active_discussion_assignments exists but incomplete:\n%\nManual intervention required. Transaction aborted.', partial_state;
        END IF;

        RAISE NOTICE 'active_discussion_assignments: All columns verified ✓';
    END IF;

    -- Verify/create foreign key to consultation_requests
    -- EF-generated name: FK_active_discussion_assignments_consultation_requests_Consult~
    SELECT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'active_discussion_assignments'
        AND constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
        AND constraint_type = 'FOREIGN KEY'
    ) INTO fk_exists;

    IF NOT fk_exists THEN
        -- Verify FK definition by content, not just name
        SELECT 
            tc.constraint_name,
            kcu.column_name,
            ccu.table_name AS foreign_table,
            ccu.column_name AS foreign_column,
            rc.delete_rule
        INTO fk_definition
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.table_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
        AND kcu.column_name = 'ConsultationRequestId'
        AND tc.constraint_type = 'FOREIGN KEY';

        IF fk_definition.constraint_name IS NOT NULL THEN
            -- FK exists but with wrong name
            RAISE EXCEPTION 'FK on ConsultationRequestId exists with wrong name: % (expected: FK_active_discussion_assignments_consultation_requests_Consult~). Manual intervention required.', fk_definition.constraint_name;
        END IF;

        -- Create FK with exact EF-generated name and CASCADE behavior
        ALTER TABLE active_discussion_assignments
        ADD CONSTRAINT "FK_active_discussion_assignments_consultation_requests_Consult~"
        FOREIGN KEY ("ConsultationRequestId")
        REFERENCES consultation_requests("Id")
        ON DELETE CASCADE;
        RAISE NOTICE 'Created FK: active_discussion_assignments -> consultation_requests (CASCADE)';
    ELSE
        -- Verify FK definition matches expectations
        SELECT 
            kcu.column_name,
            ccu.table_name AS foreign_table,
            ccu.column_name AS foreign_column,
            rc.delete_rule
        INTO fk_definition
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~';

        IF fk_definition.column_name != 'ConsultationRequestId' 
           OR fk_definition.foreign_table != 'consultation_requests'
           OR fk_definition.foreign_column != 'Id'
           OR fk_definition.delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_active_discussion_assignments_consultation_requests_Consult~ exists but definition mismatch. Expected: ConsultationRequestId -> consultation_requests.Id CASCADE. Found: % -> %.% %. Manual intervention required.', 
                fk_definition.column_name, fk_definition.foreign_table, fk_definition.foreign_column, fk_definition.delete_rule;
        END IF;
        RAISE NOTICE 'FK active_discussion_assignments -> consultation_requests verified ✓';
    END IF;

    -- Verify/create foreign key to users
    -- EF-generated name: FK_active_discussion_assignments_users_UserId
    SELECT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'active_discussion_assignments'
        AND constraint_name = 'FK_active_discussion_assignments_users_UserId'
        AND constraint_type = 'FOREIGN KEY'
    ) INTO fk_exists;

    IF NOT fk_exists THEN
        ALTER TABLE active_discussion_assignments
        ADD CONSTRAINT "FK_active_discussion_assignments_users_UserId"
        FOREIGN KEY ("UserId")
        REFERENCES users("Id")
        ON DELETE CASCADE;
        RAISE NOTICE 'Created FK: active_discussion_assignments -> users (CASCADE)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_name AS foreign_table,
            ccu.column_name AS foreign_column,
            rc.delete_rule
        INTO fk_definition
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_name = 'FK_active_discussion_assignments_users_UserId';

        IF fk_definition.column_name != 'UserId' 
           OR fk_definition.foreign_table != 'users'
           OR fk_definition.foreign_column != 'Id'
           OR fk_definition.delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_active_discussion_assignments_users_UserId exists but definition mismatch. Expected: UserId -> users.Id CASCADE. Manual intervention required.';
        END IF;
        RAISE NOTICE 'FK active_discussion_assignments -> users verified ✓';
    END IF;

    -- Verify/create unique index on UserId
    -- EF-generated name: UQ_ActiveDiscussionAssignments_UserId
    SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'UQ_ActiveDiscussionAssignments_UserId'
    ) INTO idx_exists;

    IF NOT idx_exists THEN
        CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId"
        ON active_discussion_assignments ("UserId");
        RAISE NOTICE 'Created unique index: UQ_ActiveDiscussionAssignments_UserId';
    ELSE
        RAISE NOTICE 'Index UQ_ActiveDiscussionAssignments_UserId verified ✓';
    END IF;

    -- Verify/create index on ConsultationRequestId
    -- EF-generated name: IX_ActiveDiscussionAssignments_ConsultationRequestId
    SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
    ) INTO idx_exists;

    IF NOT idx_exists THEN
        CREATE INDEX "IX_ActiveDiscussionAssignments_ConsultationRequestId"
        ON active_discussion_assignments ("ConsultationRequestId");
        RAISE NOTICE 'Created index: IX_ActiveDiscussionAssignments_ConsultationRequestId';
    ELSE
        RAISE NOTICE 'Index IX_ActiveDiscussionAssignments_ConsultationRequestId verified ✓';
    END IF;

    RAISE NOTICE 'active_discussion_assignments: Complete ✓';
END $$;

-- ============================================================================
-- SECTION 3: CREATE token_break_adjustments TABLE
-- ============================================================================
-- Source: 20261130161340_AddTokenBreakAdjustments.cs
-- Exact EF table structure with comprehensive verification
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    fk_exists BOOLEAN;
    fk_definition RECORD;
    idx_exists BOOLEAN;
BEGIN
    -- Check if table exists
    SELECT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
    ) INTO table_exists;

    IF NOT table_exists THEN
        -- Table doesn't exist - create it
        CREATE TABLE token_break_adjustments (
            "Id" SERIAL PRIMARY KEY,
            "TokenId" TEXT NOT NULL,
            "BreakLogId" INTEGER NOT NULL,
            "AdjustmentMinutes" INTEGER NOT NULL,
            "AppliedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE 'Created table token_break_adjustments';
    ELSE
        -- Table exists - verify structure
        RAISE NOTICE 'Table token_break_adjustments already exists - verifying structure...';
        
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'Id' AND data_type = 'integer'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: Id (expected INTEGER serial)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'TokenId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: TokenId (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'BreakLogId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: BreakLogId (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AdjustmentMinutes' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: AdjustmentMinutes (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AppliedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '- Missing or wrong type: AppliedAt (expected TIMESTAMPTZ NOT NULL)' || E'\n';
        END IF;

        IF partial_state != '' THEN
            RAISE EXCEPTION E'PARTIAL TABLE STATE DETECTED: token_break_adjustments exists but incomplete:\n%\nManual intervention required. Transaction aborted.', partial_state;
        END IF;

        RAISE NOTICE 'token_break_adjustments: All columns verified ✓';
    END IF;

    -- Verify/create foreign key to tokens (RESTRICT behavior per EF migration)
    -- EF-generated name: FK_token_break_adjustments_tokens_TokenId
    SELECT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'token_break_adjustments'
        AND constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
        AND constraint_type = 'FOREIGN KEY'
    ) INTO fk_exists;

    IF NOT fk_exists THEN
        ALTER TABLE token_break_adjustments
        ADD CONSTRAINT "FK_token_break_adjustments_tokens_TokenId"
        FOREIGN KEY ("TokenId")
        REFERENCES tokens("Id")
        ON DELETE RESTRICT;
        RAISE NOTICE 'Created FK: token_break_adjustments -> tokens (RESTRICT)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_name AS foreign_table,
            ccu.column_name AS foreign_column,
            rc.delete_rule
        INTO fk_definition
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_name = 'FK_token_break_adjustments_tokens_TokenId';

        IF fk_definition.column_name != 'TokenId' 
           OR fk_definition.foreign_table != 'tokens'
           OR fk_definition.foreign_column != 'Id'
           OR fk_definition.delete_rule != 'RESTRICT' THEN
            RAISE EXCEPTION 'FK FK_token_break_adjustments_tokens_TokenId exists but definition mismatch. Expected: TokenId -> tokens.Id RESTRICT. Manual intervention required.';
        END IF;
        RAISE NOTICE 'FK token_break_adjustments -> tokens verified ✓';
    END IF;

    -- Verify/create foreign key to BreakLogs (CASCADE behavior per EF migration)
    -- EF-generated name: FK_token_break_adjustments_BreakLogs_BreakLogId
    SELECT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'token_break_adjustments'
        AND constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
        AND constraint_type = 'FOREIGN KEY'
    ) INTO fk_exists;

    IF NOT fk_exists THEN
        ALTER TABLE token_break_adjustments
        ADD CONSTRAINT "FK_token_break_adjustments_BreakLogs_BreakLogId"
        FOREIGN KEY ("BreakLogId")
        REFERENCES "BreakLogs"("Id")
        ON DELETE CASCADE;
        RAISE NOTICE 'Created FK: token_break_adjustments -> BreakLogs (CASCADE)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_name AS foreign_table,
            ccu.column_name AS foreign_column,
            rc.delete_rule
        INTO fk_definition
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_name = kcu.constraint_name
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId';

        IF fk_definition.column_name != 'BreakLogId' 
           OR fk_definition.foreign_table != 'BreakLogs'
           OR fk_definition.foreign_column != 'Id'
           OR fk_definition.delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_token_break_adjustments_BreakLogs_BreakLogId exists but definition mismatch. Expected: BreakLogId -> BreakLogs.Id CASCADE. Manual intervention required.';
        END IF;
        RAISE NOTICE 'FK token_break_adjustments -> BreakLogs verified ✓';
    END IF;

    -- Verify/create unique index on TokenId + BreakLogId
    -- EF-generated name: IX_token_break_adjustments_token_break
    SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_token_break'
    ) INTO idx_exists;

    IF NOT idx_exists THEN
        CREATE UNIQUE INDEX "IX_token_break_adjustments_token_break"
        ON token_break_adjustments ("TokenId", "BreakLogId");
        RAISE NOTICE 'Created unique index: IX_token_break_adjustments_token_break';
    ELSE
        RAISE NOTICE 'Index IX_token_break_adjustments_token_break verified ✓';
    END IF;

    -- Verify/create index on BreakLogId
    -- EF-generated name: IX_token_break_adjustments_BreakLogId
    SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_BreakLogId'
    ) INTO idx_exists;

    IF NOT idx_exists THEN
        CREATE INDEX "IX_token_break_adjustments_BreakLogId"
        ON token_break_adjustments ("BreakLogId");
        RAISE NOTICE 'Created index: IX_token_break_adjustments_BreakLogId';
    ELSE
        RAISE NOTICE 'Index IX_token_break_adjustments_BreakLogId verified ✓';
    END IF;

    RAISE NOTICE 'token_break_adjustments: Complete ✓';
END $$;

-- ============================================================================
-- FINAL VERIFICATION
-- ============================================================================
-- Comprehensive check that all expected objects exist with correct definitions
-- ============================================================================

DO $$
DECLARE
    missing_objects TEXT := '';
    verification_errors TEXT := '';
BEGIN
    RAISE NOTICE 'Starting final verification...';

    -- Verify consultation_requests columns
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name = 'DutyCoverCategory' AND data_type = 'text' AND is_nullable = 'YES'
    ) THEN
        missing_objects := missing_objects || '- consultation_requests.DutyCoverCategory (TEXT NULL)' || E'\n';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name = 'DutyCoverPersonId' AND data_type = 'integer' AND is_nullable = 'YES'
    ) THEN
        missing_objects := missing_objects || '- consultation_requests.DutyCoverPersonId (INTEGER NULL)' || E'\n';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name = 'EndedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'YES'
    ) THEN
        missing_objects := missing_objects || '- consultation_requests.EndedAt (TIMESTAMPTZ NULL)' || E'\n';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name = 'RequestedDurationMinutes' AND data_type = 'integer' AND is_nullable = 'YES'
    ) THEN
        missing_objects := missing_objects || '- consultation_requests.RequestedDurationMinutes (INTEGER NULL)' || E'\n';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name = 'StartedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'YES'
    ) THEN
        missing_objects := missing_objects || '- consultation_requests.StartedAt (TIMESTAMPTZ NULL)' || E'\n';
    END IF;

    -- Verify active_discussion_assignments table and all objects
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
    ) THEN
        missing_objects := missing_objects || '- Table: active_discussion_assignments' || E'\n';
    ELSE
        -- Verify FK to consultation_requests
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
            WHERE tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
            AND kcu.column_name = 'ConsultationRequestId'
            AND ccu.table_name = 'consultation_requests'
            AND ccu.column_name = 'Id'
        ) THEN
            missing_objects := missing_objects || '- FK: active_discussion_assignments.ConsultationRequestId -> consultation_requests.Id' || E'\n';
        END IF;

        -- Verify FK to users
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
            WHERE tc.constraint_name = 'FK_active_discussion_assignments_users_UserId'
            AND kcu.column_name = 'UserId'
            AND ccu.table_name = 'users'
            AND ccu.column_name = 'Id'
        ) THEN
            missing_objects := missing_objects || '- FK: active_discussion_assignments.UserId -> users.Id' || E'\n';
        END IF;

        -- Verify unique index on UserId
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = 'active_discussion_assignments'
            AND indexname = 'UQ_ActiveDiscussionAssignments_UserId'
        ) THEN
            missing_objects := missing_objects || '- Index: UQ_ActiveDiscussionAssignments_UserId' || E'\n';
        END IF;

        -- Verify index on ConsultationRequestId
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = 'active_discussion_assignments'
            AND indexname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
        ) THEN
            missing_objects := missing_objects || '- Index: IX_ActiveDiscussionAssignments_ConsultationRequestId' || E'\n';
        END IF;
    END IF;

    -- Verify token_break_adjustments table and all objects
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
    ) THEN
        missing_objects := missing_objects || '- Table: token_break_adjustments' || E'\n';
    ELSE
        -- Verify FK to tokens
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
            WHERE tc.constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
            AND kcu.column_name = 'TokenId'
            AND ccu.table_name = 'tokens'
            AND ccu.column_name = 'Id'
        ) THEN
            missing_objects := missing_objects || '- FK: token_break_adjustments.TokenId -> tokens.Id' || E'\n';
        END IF;

        -- Verify FK to BreakLogs
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name
            WHERE tc.constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
            AND kcu.column_name = 'BreakLogId'
            AND ccu.table_name = 'BreakLogs'
            AND ccu.column_name = 'Id'
        ) THEN
            missing_objects := missing_objects || '- FK: token_break_adjustments.BreakLogId -> BreakLogs.Id' || E'\n';
        END IF;

        -- Verify unique index on TokenId + BreakLogId
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = 'token_break_adjustments'
            AND indexname = 'IX_token_break_adjustments_token_break'
        ) THEN
            missing_objects := missing_objects || '- Index: IX_token_break_adjustments_token_break' || E'\n';
        END IF;

        -- Verify index on BreakLogId
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = 'token_break_adjustments'
            AND indexname = 'IX_token_break_adjustments_BreakLogId'
        ) THEN
            missing_objects := missing_objects || '- Index: IX_token_break_adjustments_BreakLogId' || E'\n';
        END IF;
    END IF;

    -- Abort if any objects missing
    IF missing_objects != '' THEN
        RAISE EXCEPTION E'FINAL VERIFICATION FAILED - Missing or incorrect schema objects:\n%\nTransaction will be rolled back.', missing_objects;
    END IF;

    RAISE NOTICE '============================================================================';
    RAISE NOTICE 'FINAL VERIFICATION PASSED ✓';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE 'All schema changes applied successfully:';
    RAISE NOTICE '  ✓ consultation_requests: 5 Phase 2 columns added';
    RAISE NOTICE '  ✓ active_discussion_assignments: Table created with 2 FKs and 2 indexes';
    RAISE NOTICE '  ✓ token_break_adjustments: Table created with 2 FKs and 2 indexes';
    RAISE NOTICE '  ✓ All foreign key types verified (TEXT/INTEGER compatibility)';
    RAISE NOTICE '  ✓ All constraint names match EF migrations';
    RAISE NOTICE '============================================================================';
END $$;

COMMIT;

-- ============================================================================
-- EXECUTION COMPLETE - TRANSACTION COMMITTED
-- ============================================================================
-- Next steps:
-- 1. Run CORRECTED_NEON_POST_CHECK.sql to verify schema state
-- 2. Restart application servers (clear schema cache)
-- 3. Test ExpertDiscussionExpirationService.AutoCompleteExpiredDiscussionsAsync()
-- 4. Monitor application logs for SQLSTATE 42703 errors (should be resolved)
-- 5. Wait 24 hours before considering deferred features
-- ============================================================================
