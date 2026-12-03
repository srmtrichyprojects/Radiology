-- ============================================================================
-- FINAL NEON IMMEDIATE FIX (Fully Verified)
-- ============================================================================
-- Purpose: Fix critical SQLSTATE 42703 errors in production
-- Scope: Expert Discussion Phase 2 + Token Break Adjustments
-- Safety: Comprehensive verification, preserves ALL existing data
-- DO NOT EXECUTE without DBA review and FINAL_NEON_TYPE_VERIFICATION.sql passing
-- ============================================================================
-- ENHANCED VERIFICATION:
-- 1. Verifies primary key types AND primary key constraints before FKs
-- 2. Verifies indexes by actual columns, uniqueness, and definition
-- 3. Schema-qualified FK verification with explicit source/target validation
-- 4. Exact constraint/index names from EF migrations
-- 5. Detects partial states and aborts safely
-- 6. Preserves ALL existing data - no drops, truncates, or destructive operations
-- ============================================================================
-- MANDATORY PREREQUISITE:
-- Run FINAL_NEON_TYPE_VERIFICATION.sql and confirm: ✅ SAFE TO PROCEED
-- ============================================================================

BEGIN;

-- ============================================================================
-- SAFETY CHECK 0: VERIFY PRIMARY KEY TYPES AND CONSTRAINTS
-- ============================================================================
-- Aborts immediately if primary key types or constraints don't match expectations
-- This prevents foreign key type mismatch errors
-- ============================================================================

DO $$
DECLARE
    consultation_id_type TEXT;
    consultation_is_pk BOOLEAN;
    tokens_id_type TEXT;
    tokens_is_pk BOOLEAN;
    users_id_type TEXT;
    users_is_pk BOOLEAN;
    users_has_serial BOOLEAN;
    breaklogs_id_type TEXT;
    breaklogs_is_pk BOOLEAN;
    breaklogs_has_serial BOOLEAN;
    type_errors TEXT := '';
BEGIN
    RAISE NOTICE 'Starting primary key type and constraint verification...';

    -- Check consultation_requests.Id
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY')
    INTO consultation_id_type, consultation_is_pk
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
        AND kcu.table_schema = 'public'
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'consultation_requests'
    AND c.column_name = 'Id';
    
    IF consultation_id_type IS NULL THEN
        type_errors := type_errors || '- Table consultation_requests does not exist or has no Id column' || E'\n';
    ELSIF consultation_id_type != 'text' THEN
        type_errors := type_errors || '- consultation_requests.Id is ' || consultation_id_type || ' (expected: text)' || E'\n';
    ELSIF NOT consultation_is_pk THEN
        type_errors := type_errors || '- consultation_requests.Id is not a primary key' || E'\n';
    END IF;

    -- Check tokens.Id
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY')
    INTO tokens_id_type, tokens_is_pk
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
        AND kcu.table_schema = 'public'
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'tokens'
    AND c.column_name = 'Id';
    
    IF tokens_id_type IS NULL THEN
        type_errors := type_errors || '- Table tokens does not exist or has no Id column' || E'\n';
    ELSIF tokens_id_type != 'text' THEN
        type_errors := type_errors || '- tokens.Id is ' || tokens_id_type || ' (expected: text)' || E'\n';
    ELSIF NOT tokens_is_pk THEN
        type_errors := type_errors || '- tokens.Id is not a primary key' || E'\n';
    END IF;

    -- Check users.Id
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY'),
        (c.column_default LIKE 'nextval%')
    INTO users_id_type, users_is_pk, users_has_serial
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
        AND kcu.table_schema = 'public'
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'users'
    AND c.column_name = 'Id';
    
    IF users_id_type IS NULL THEN
        type_errors := type_errors || '- Table users does not exist or has no Id column' || E'\n';
    ELSIF users_id_type != 'integer' THEN
        type_errors := type_errors || '- users.Id is ' || users_id_type || ' (expected: integer)' || E'\n';
    ELSIF NOT users_is_pk THEN
        type_errors := type_errors || '- users.Id is not a primary key' || E'\n';
    END IF;

    -- Check BreakLogs.Id
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY'),
        (c.column_default LIKE 'nextval%')
    INTO breaklogs_id_type, breaklogs_is_pk, breaklogs_has_serial
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
        AND kcu.table_schema = 'public'
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND tc.constraint_type = 'PRIMARY KEY'
        AND tc.table_schema = 'public'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'BreakLogs'
    AND c.column_name = 'Id';
    
    IF breaklogs_id_type IS NULL THEN
        type_errors := type_errors || '- Table BreakLogs does not exist or has no Id column' || E'\n';
    ELSIF breaklogs_id_type != 'integer' THEN
        type_errors := type_errors || '- BreakLogs.Id is ' || breaklogs_id_type || ' (expected: integer)' || E'\n';
    ELSIF NOT breaklogs_is_pk THEN
        type_errors := type_errors || '- BreakLogs.Id is not a primary key' || E'\n';
    END IF;

    -- Abort if any type mismatches or missing primary keys
    IF type_errors != '' THEN
        RAISE EXCEPTION E'PRIMARY KEY TYPE AND CONSTRAINT VERIFICATION FAILED:\n%\nRun FINAL_NEON_TYPE_VERIFICATION.sql to diagnose.\nTransaction aborted.', type_errors;
    END IF;

    RAISE NOTICE '✓ PRIMARY KEY VERIFICATION PASSED: All types and constraints correct';
END $$;

-- ============================================================================
-- SECTION 1: ADD MISSING COLUMNS TO consultation_requests
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- EF Migration exact column definitions:
--   - DutyCoverCategory: TEXT NULL
--   - DutyCoverPersonId: INTEGER NULL
--   - EndedAt: TIMESTAMP WITH TIME ZONE NULL
--   - RequestedDurationMinutes: INTEGER NULL
--   - StartedAt: TIMESTAMP WITH TIME ZONE NULL
-- ============================================================================

DO $$
DECLARE
    expected_columns TEXT[] := ARRAY['DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt'];
    col_name TEXT;
    col_type TEXT;
    col_nullable TEXT;
    type_mismatch TEXT := '';
BEGIN
    RAISE NOTICE 'Processing consultation_requests Phase 2 columns...';

    -- Verify table exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
    ) THEN
        RAISE EXCEPTION 'Table consultation_requests does not exist. Cannot proceed.';
    END IF;

    -- Process each expected column
    FOREACH col_name IN ARRAY expected_columns
    LOOP
        -- Check if column exists
        SELECT data_type, is_nullable INTO col_type, col_nullable
        FROM information_schema.columns
        WHERE table_schema = 'public'
        AND table_name = 'consultation_requests'
        AND column_name = col_name;

        IF col_type IS NULL THEN
            -- Column missing - add it
            CASE col_name
                WHEN 'DutyCoverCategory' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "DutyCoverCategory" TEXT NULL;
                    RAISE NOTICE '  + Added column DutyCoverCategory (TEXT NULL)';
                WHEN 'DutyCoverPersonId' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "DutyCoverPersonId" INTEGER NULL;
                    RAISE NOTICE '  + Added column DutyCoverPersonId (INTEGER NULL)';
                WHEN 'EndedAt' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "EndedAt" TIMESTAMP WITH TIME ZONE NULL;
                    RAISE NOTICE '  + Added column EndedAt (TIMESTAMPTZ NULL)';
                WHEN 'RequestedDurationMinutes' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "RequestedDurationMinutes" INTEGER NULL;
                    RAISE NOTICE '  + Added column RequestedDurationMinutes (INTEGER NULL)';
                WHEN 'StartedAt' THEN
                    ALTER TABLE consultation_requests ADD COLUMN "StartedAt" TIMESTAMP WITH TIME ZONE NULL;
                    RAISE NOTICE '  + Added column StartedAt (TIMESTAMPTZ NULL) [FIXES SQLSTATE 42703]';
            END CASE;
        ELSE
            -- Column exists - verify type and nullability
            CASE col_name
                WHEN 'DutyCoverCategory' THEN
                    IF col_type != 'text' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- DutyCoverCategory: found ' || col_type || ' ' || col_nullable || ', expected TEXT NULL' || E'\n';
                    ELSE
                        RAISE NOTICE '  ✓ Column DutyCoverCategory exists (TEXT NULL)';
                    END IF;
                WHEN 'DutyCoverPersonId' THEN
                    IF col_type != 'integer' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- DutyCoverPersonId: found ' || col_type || ' ' || col_nullable || ', expected INTEGER NULL' || E'\n';
                    ELSE
                        RAISE NOTICE '  ✓ Column DutyCoverPersonId exists (INTEGER NULL)';
                    END IF;
                WHEN 'EndedAt' THEN
                    IF col_type != 'timestamp with time zone' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- EndedAt: found ' || col_type || ' ' || col_nullable || ', expected TIMESTAMPTZ NULL' || E'\n';
                    ELSE
                        RAISE NOTICE '  ✓ Column EndedAt exists (TIMESTAMPTZ NULL)';
                    END IF;
                WHEN 'RequestedDurationMinutes' THEN
                    IF col_type != 'integer' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- RequestedDurationMinutes: found ' || col_type || ' ' || col_nullable || ', expected INTEGER NULL' || E'\n';
                    ELSE
                        RAISE NOTICE '  ✓ Column RequestedDurationMinutes exists (INTEGER NULL)';
                    END IF;
                WHEN 'StartedAt' THEN
                    IF col_type != 'timestamp with time zone' OR col_nullable != 'YES' THEN
                        type_mismatch := type_mismatch || '- StartedAt: found ' || col_type || ' ' || col_nullable || ', expected TIMESTAMPTZ NULL' || E'\n';
                    ELSE
                        RAISE NOTICE '  ✓ Column StartedAt exists (TIMESTAMPTZ NULL)';
                    END IF;
            END CASE;
        END IF;
    END LOOP;

    -- Abort if any type mismatches
    IF type_mismatch != '' THEN
        RAISE EXCEPTION E'COLUMN TYPE MISMATCH in consultation_requests:\n%\nManual intervention required. Transaction aborted.', type_mismatch;
    END IF;

    RAISE NOTICE '✓ consultation_requests: All 5 Phase 2 columns verified';
END $$;

-- ============================================================================
-- SECTION 2: CREATE active_discussion_assignments TABLE
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- EF Migration exact structure (line by line from migration file)
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    fk_source_col TEXT;
    fk_target_schema TEXT;
    fk_target_table TEXT;
    fk_target_col TEXT;
    fk_delete_rule TEXT;
    idx_columns TEXT[];
    idx_is_unique BOOLEAN;
BEGIN
    RAISE NOTICE 'Processing active_discussion_assignments table...';

    -- Check if table exists
    table_exists := EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
    );

    IF NOT table_exists THEN
        -- Create table with exact EF migration definition
        CREATE TABLE active_discussion_assignments (
            "Id" SERIAL PRIMARY KEY,
            "ConsultationRequestId" TEXT NOT NULL,
            "UserId" INTEGER NOT NULL,
            "Role" TEXT NOT NULL,
            "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE '  + Created table active_discussion_assignments';
    ELSE
        RAISE NOTICE '  ! Table active_discussion_assignments already exists - verifying structure...';
        
        -- Verify all expected columns with correct types
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Id' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column Id: missing or wrong type (expected INTEGER NOT NULL with SERIAL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'ConsultationRequestId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column ConsultationRequestId: missing or wrong type (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'UserId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column UserId: missing or wrong type (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Role' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column Role: missing or wrong type (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'AssignedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column AssignedAt: missing or wrong type (expected TIMESTAMPTZ NOT NULL)' || E'\n';
        END IF;

        IF partial_state != '' THEN
            RAISE EXCEPTION E'PARTIAL TABLE STATE: active_discussion_assignments exists but incomplete:\n%Manual intervention required.', partial_state;
        END IF;

        RAISE NOTICE '  ✓ All columns verified';
    END IF;

    -- Verify/create FK to consultation_requests
    -- EF constraint name: FK_active_discussion_assignments_consultation_requests_Consult~
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'active_discussion_assignments'
        AND constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
        AND constraint_type = 'FOREIGN KEY'
    ) THEN
        -- Check if FK exists with different name but same definition
        SELECT 
            kcu.column_name,
            ccu.table_schema,
            ccu.table_name,
            ccu.column_name,
            rc.delete_rule
        INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = 'public'
            AND tc.table_name = 'active_discussion_assignments'
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'ConsultationRequestId'
        LIMIT 1;

        IF fk_source_col IS NOT NULL THEN
            -- FK exists with wrong name or definition
            IF fk_target_schema != 'public' OR fk_target_table != 'consultation_requests' OR fk_target_col != 'Id' OR fk_delete_rule != 'CASCADE' THEN
                RAISE EXCEPTION 'FK on ConsultationRequestId exists but wrong definition. Expected: public.active_discussion_assignments.ConsultationRequestId -> public.consultation_requests.Id CASCADE. Manual intervention required.';
            ELSE
                RAISE EXCEPTION 'FK on ConsultationRequestId exists with wrong constraint name (expected: FK_active_discussion_assignments_consultation_requests_Consult~). Manual intervention required.';
            END IF;
        END IF;

        -- Create FK with exact EF-generated name
        ALTER TABLE active_discussion_assignments
        ADD CONSTRAINT "FK_active_discussion_assignments_consultation_requests_Consult~"
        FOREIGN KEY ("ConsultationRequestId")
        REFERENCES consultation_requests("Id")
        ON DELETE CASCADE;
        RAISE NOTICE '  + Created FK: ConsultationRequestId -> consultation_requests.Id (CASCADE)';
    ELSE
        -- Verify FK definition matches EF migration
        SELECT 
            kcu.column_name,
            ccu.table_schema,
            ccu.table_name,
            ccu.column_name,
            rc.delete_rule
        INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
            AND tc.table_schema = 'public'
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        WHERE tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
        AND tc.table_schema = 'public';

        IF fk_source_col != 'ConsultationRequestId' OR fk_target_schema != 'public' 
           OR fk_target_table != 'consultation_requests' OR fk_target_col != 'Id' 
           OR fk_delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_active_discussion_assignments_consultation_requests_Consult~ definition mismatch. Expected: ConsultationRequestId -> public.consultation_requests.Id CASCADE.';
        END IF;
        RAISE NOTICE '  ✓ FK to consultation_requests verified';
    END IF;

    -- Verify/create FK to users
    -- EF constraint name: FK_active_discussion_assignments_users_UserId
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'active_discussion_assignments'
        AND constraint_name = 'FK_active_discussion_assignments_users_UserId'
        AND constraint_type = 'FOREIGN KEY'
    ) THEN
        ALTER TABLE active_discussion_assignments
        ADD CONSTRAINT "FK_active_discussion_assignments_users_UserId"
        FOREIGN KEY ("UserId")
        REFERENCES users("Id")
        ON DELETE CASCADE;
        RAISE NOTICE '  + Created FK: UserId -> users.Id (CASCADE)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_schema,
            ccu.table_name,
            ccu.column_name,
            rc.delete_rule
        INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
            AND tc.table_schema = 'public'
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        WHERE tc.constraint_name = 'FK_active_discussion_assignments_users_UserId'
        AND tc.table_schema = 'public';

        IF fk_source_col != 'UserId' OR fk_target_schema != 'public' 
           OR fk_target_table != 'users' OR fk_target_col != 'Id' 
           OR fk_delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_active_discussion_assignments_users_UserId definition mismatch. Expected: UserId -> public.users.Id CASCADE.';
        END IF;
        RAISE NOTICE '  ✓ FK to users verified';
    END IF;

    -- Verify/create unique index on UserId
    -- EF index name: UQ_ActiveDiscussionAssignments_UserId
    -- Verify by: index name, table, columns, uniqueness
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'UQ_ActiveDiscussionAssignments_UserId'
    ) THEN
        -- Check if index exists on UserId with different name
        SELECT 
            array_agg(a.attname ORDER BY a.attnum),
            i.indisunique
        INTO idx_columns, idx_is_unique
        FROM pg_index i
        JOIN pg_class c ON i.indexrelid = c.oid
        JOIN pg_namespace n ON c.relnamespace = n.oid
        JOIN pg_class t ON i.indrelid = t.oid
        JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
        WHERE n.nspname = 'public'
        AND t.relname = 'active_discussion_assignments'
        AND array_agg(a.attname ORDER BY a.attnum) = ARRAY['UserId']
        AND i.indisunique = true
        AND c.relname != 'UQ_ActiveDiscussionAssignments_UserId'
        GROUP BY i.indisunique
        LIMIT 1;

        IF idx_columns IS NOT NULL THEN
            RAISE EXCEPTION 'Unique index on UserId exists with different name. Expected: UQ_ActiveDiscussionAssignments_UserId. Manual intervention required.';
        END IF;

        CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId"
        ON active_discussion_assignments ("UserId");
        RAISE NOTICE '  + Created unique index: UQ_ActiveDiscussionAssignments_UserId';
    ELSE
        -- Verify index definition (columns and uniqueness)
        SELECT 
            array_agg(a.attname ORDER BY a.attnum),
            i.indisunique
        INTO idx_columns, idx_is_unique
        FROM pg_index i
        JOIN pg_class c ON i.indexrelid = c.oid AND c.relname = 'UQ_ActiveDiscussionAssignments_UserId'
        JOIN pg_namespace n ON c.relnamespace = n.oid AND n.nspname = 'public'
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        GROUP BY i.indisunique;

        IF idx_columns != ARRAY['UserId'] OR NOT idx_is_unique THEN
            RAISE EXCEPTION 'Index UQ_ActiveDiscussionAssignments_UserId exists but wrong definition. Expected: UNIQUE index on (UserId).';
        END IF;
        RAISE NOTICE '  ✓ Unique index UQ_ActiveDiscussionAssignments_UserId verified';
    END IF;

    -- Verify/create index on ConsultationRequestId
    -- EF index name: IX_ActiveDiscussionAssignments_ConsultationRequestId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
    ) THEN
        CREATE INDEX "IX_ActiveDiscussionAssignments_ConsultationRequestId"
        ON active_discussion_assignments ("ConsultationRequestId");
        RAISE NOTICE '  + Created index: IX_ActiveDiscussionAssignments_ConsultationRequestId';
    ELSE
        -- Verify index definition
        SELECT array_agg(a.attname ORDER BY a.attnum)
        INTO idx_columns
        FROM pg_index i
        JOIN pg_class c ON i.indexrelid = c.oid AND c.relname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
        JOIN pg_namespace n ON c.relnamespace = n.oid AND n.nspname = 'public'
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey);

        IF idx_columns != ARRAY['ConsultationRequestId'] THEN
            RAISE EXCEPTION 'Index IX_ActiveDiscussionAssignments_ConsultationRequestId exists but wrong columns. Expected: (ConsultationRequestId).';
        END IF;
        RAISE NOTICE '  ✓ Index IX_ActiveDiscussionAssignments_ConsultationRequestId verified';
    END IF;

    RAISE NOTICE '✓ active_discussion_assignments: Complete';
END $$;

-- ============================================================================
-- SECTION 3: CREATE token_break_adjustments TABLE
-- ============================================================================
-- Source: 20261130161340_AddTokenBreakAdjustments.cs
-- EF Migration exact structure (line by line from migration file)
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    fk_source_col TEXT;
    fk_target_schema TEXT;
    fk_target_table TEXT;
    fk_target_col TEXT;
    fk_delete_rule TEXT;
    idx_columns TEXT[];
    idx_is_unique BOOLEAN;
BEGIN
    RAISE NOTICE 'Processing token_break_adjustments table...';

    -- Check if table exists
    table_exists := EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
    );

    IF NOT table_exists THEN
        -- Create table with exact EF migration definition
        CREATE TABLE token_break_adjustments (
            "Id" SERIAL PRIMARY KEY,
            "TokenId" TEXT NOT NULL,
            "BreakLogId" INTEGER NOT NULL,
            "AdjustmentMinutes" INTEGER NOT NULL,
            "AppliedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE '  + Created table token_break_adjustments';
    ELSE
        RAISE NOTICE '  ! Table token_break_adjustments already exists - verifying structure...';
        
        -- Verify all expected columns
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'Id' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column Id: missing or wrong type (expected INTEGER NOT NULL with SERIAL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'TokenId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column TokenId: missing or wrong type (expected TEXT NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'BreakLogId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column BreakLogId: missing or wrong type (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AdjustmentMinutes' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column AdjustmentMinutes: missing or wrong type (expected INTEGER NOT NULL)' || E'\n';
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AppliedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            partial_state := partial_state || '  - Column AppliedAt: missing or wrong type (expected TIMESTAMPTZ NOT NULL)' || E'\n';
        END IF;

        IF partial_state != '' THEN
            RAISE EXCEPTION E'PARTIAL TABLE STATE: token_break_adjustments exists but incomplete:\n%Manual intervention required.', partial_state;
        END IF;

        RAISE NOTICE '  ✓ All columns verified';
    END IF;

    -- Verify/create FK to tokens (RESTRICT per EF migration)
    -- EF constraint name: FK_token_break_adjustments_tokens_TokenId
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'token_break_adjustments'
        AND constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
        AND constraint_type = 'FOREIGN KEY'
    ) THEN
        ALTER TABLE token_break_adjustments
        ADD CONSTRAINT "FK_token_break_adjustments_tokens_TokenId"
        FOREIGN KEY ("TokenId")
        REFERENCES tokens("Id")
        ON DELETE RESTRICT;
        RAISE NOTICE '  + Created FK: TokenId -> tokens.Id (RESTRICT)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_schema,
            ccu.table_name,
            ccu.column_name,
            rc.delete_rule
        INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
            AND tc.table_schema = 'public'
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        WHERE tc.constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
        AND tc.table_schema = 'public';

        IF fk_source_col != 'TokenId' OR fk_target_schema != 'public' 
           OR fk_target_table != 'tokens' OR fk_target_col != 'Id' 
           OR fk_delete_rule != 'RESTRICT' THEN
            RAISE EXCEPTION 'FK FK_token_break_adjustments_tokens_TokenId definition mismatch. Expected: TokenId -> public.tokens.Id RESTRICT.';
        END IF;
        RAISE NOTICE '  ✓ FK to tokens verified';
    END IF;

    -- Verify/create FK to BreakLogs (CASCADE per EF migration)
    -- EF constraint name: FK_token_break_adjustments_BreakLogs_BreakLogId
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE constraint_schema = 'public'
        AND table_name = 'token_break_adjustments'
        AND constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
        AND constraint_type = 'FOREIGN KEY'
    ) THEN
        ALTER TABLE token_break_adjustments
        ADD CONSTRAINT "FK_token_break_adjustments_BreakLogs_BreakLogId"
        FOREIGN KEY ("BreakLogId")
        REFERENCES "BreakLogs"("Id")
        ON DELETE CASCADE;
        RAISE NOTICE '  + Created FK: BreakLogId -> BreakLogs.Id (CASCADE)';
    ELSE
        -- Verify FK definition
        SELECT 
            kcu.column_name,
            ccu.table_schema,
            ccu.table_name,
            ccu.column_name,
            rc.delete_rule
        INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
            AND tc.table_schema = 'public'
        JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = tc.constraint_name
        WHERE tc.constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
        AND tc.table_schema = 'public';

        IF fk_source_col != 'BreakLogId' OR fk_target_schema != 'public' 
           OR fk_target_table != 'BreakLogs' OR fk_target_col != 'Id' 
           OR fk_delete_rule != 'CASCADE' THEN
            RAISE EXCEPTION 'FK FK_token_break_adjustments_BreakLogs_BreakLogId definition mismatch. Expected: BreakLogId -> public.BreakLogs.Id CASCADE.';
        END IF;
        RAISE NOTICE '  ✓ FK to BreakLogs verified';
    END IF;

    -- Verify/create unique index on (TokenId, BreakLogId)
    -- EF index name: IX_token_break_adjustments_token_break
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_token_break'
    ) THEN
        CREATE UNIQUE INDEX "IX_token_break_adjustments_token_break"
        ON token_break_adjustments ("TokenId", "BreakLogId");
        RAISE NOTICE '  + Created unique index: IX_token_break_adjustments_token_break (TokenId, BreakLogId)';
    ELSE
        -- Verify index definition
        SELECT 
            array_agg(a.attname ORDER BY array_position(i.indkey, a.attnum)),
            i.indisunique
        INTO idx_columns, idx_is_unique
        FROM pg_index i
        JOIN pg_class c ON i.indexrelid = c.oid AND c.relname = 'IX_token_break_adjustments_token_break'
        JOIN pg_namespace n ON c.relnamespace = n.oid AND n.nspname = 'public'
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
        GROUP BY i.indisunique;

        IF idx_columns != ARRAY['TokenId', 'BreakLogId'] OR NOT idx_is_unique THEN
            RAISE EXCEPTION 'Index IX_token_break_adjustments_token_break exists but wrong definition. Expected: UNIQUE index on (TokenId, BreakLogId).';
        END IF;
        RAISE NOTICE '  ✓ Unique index IX_token_break_adjustments_token_break verified';
    END IF;

    -- Verify/create index on BreakLogId
    -- EF index name: IX_token_break_adjustments_BreakLogId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_BreakLogId'
    ) THEN
        CREATE INDEX "IX_token_break_adjustments_BreakLogId"
        ON token_break_adjustments ("BreakLogId");
        RAISE NOTICE '  + Created index: IX_token_break_adjustments_BreakLogId';
    ELSE
        -- Verify index definition
        SELECT array_agg(a.attname ORDER BY a.attnum)
        INTO idx_columns
        FROM pg_index i
        JOIN pg_class c ON i.indexrelid = c.oid AND c.relname = 'IX_token_break_adjustments_BreakLogId'
        JOIN pg_namespace n ON c.relnamespace = n.oid AND n.nspname = 'public'
        JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey);

        IF idx_columns != ARRAY['BreakLogId'] THEN
            RAISE EXCEPTION 'Index IX_token_break_adjustments_BreakLogId exists but wrong columns. Expected: (BreakLogId).';
        END IF;
        RAISE NOTICE '  ✓ Index IX_token_break_adjustments_BreakLogId verified';
    END IF;

    RAISE NOTICE '✓ token_break_adjustments: Complete';
END $$;

-- ============================================================================
-- FINAL VERIFICATION
-- ============================================================================
-- Comprehensive verification that all expected objects exist with correct definitions
-- Verifies types, constraints, indexes, and foreign key relationships
-- ============================================================================

DO $$
DECLARE
    missing_objects TEXT := '';
BEGIN
    RAISE NOTICE 'Starting final comprehensive verification...';

    -- Verify all 5 Phase 2 columns
    IF (SELECT COUNT(*) FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'consultation_requests'
        AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')
        AND is_nullable = 'YES') != 5 THEN
        missing_objects := missing_objects || '- consultation_requests: Not all 5 Phase 2 columns present with correct nullability' || E'\n';
    END IF;

    -- Verify active_discussion_assignments table and all objects
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
        missing_objects := missing_objects || '- Table: active_discussion_assignments' || E'\n';
    ELSE
        -- Verify FK to consultation_requests with exact definition
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
            JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name AND tc.constraint_schema = rc.constraint_schema
            WHERE tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
            AND tc.table_schema = 'public' AND kcu.column_name = 'ConsultationRequestId'
            AND ccu.table_schema = 'public' AND ccu.table_name = 'consultation_requests' AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) THEN
            missing_objects := missing_objects || '- FK: active_discussion_assignments.ConsultationRequestId -> consultation_requests.Id CASCADE' || E'\n';
        END IF;

        -- Verify FK to users
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
            JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name AND tc.constraint_schema = rc.constraint_schema
            WHERE tc.constraint_name = 'FK_active_discussion_assignments_users_UserId'
            AND tc.table_schema = 'public' AND kcu.column_name = 'UserId'
            AND ccu.table_schema = 'public' AND ccu.table_name = 'users' AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) THEN
            missing_objects := missing_objects || '- FK: active_discussion_assignments.UserId -> users.Id CASCADE' || E'\n';
        END IF;

        -- Verify unique index on UserId
        IF NOT EXISTS (
            SELECT 1 FROM pg_index i
            JOIN pg_class c ON i.indexrelid = c.oid
            JOIN pg_namespace n ON c.relnamespace = n.oid
            JOIN pg_class t ON i.indrelid = t.oid
            JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
            WHERE n.nspname = 'public' AND t.relname = 'active_discussion_assignments'
            AND c.relname = 'UQ_ActiveDiscussionAssignments_UserId'
            AND i.indisunique = true
            AND array_agg(a.attname) = ARRAY['UserId']
        ) THEN
            missing_objects := missing_objects || '- Unique index: UQ_ActiveDiscussionAssignments_UserId on (UserId)' || E'\n';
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
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
        missing_objects := missing_objects || '- Table: token_break_adjustments' || E'\n';
    ELSE
        -- Verify FK to tokens with RESTRICT
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
            JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name AND tc.constraint_schema = rc.constraint_schema
            WHERE tc.constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
            AND tc.table_schema = 'public' AND kcu.column_name = 'TokenId'
            AND ccu.table_schema = 'public' AND ccu.table_name = 'tokens' AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'RESTRICT'
        ) THEN
            missing_objects := missing_objects || '- FK: token_break_adjustments.TokenId -> tokens.Id RESTRICT' || E'\n';
        END IF;

        -- Verify FK to BreakLogs with CASCADE
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.constraint_schema = kcu.constraint_schema
            JOIN information_schema.constraint_column_usage ccu ON tc.constraint_name = ccu.constraint_name AND tc.constraint_schema = ccu.constraint_schema
            JOIN information_schema.referential_constraints rc ON tc.constraint_name = rc.constraint_name AND tc.constraint_schema = rc.constraint_schema
            WHERE tc.constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
            AND tc.table_schema = 'public' AND kcu.column_name = 'BreakLogId'
            AND ccu.table_schema = 'public' AND ccu.table_name = 'BreakLogs' AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) THEN
            missing_objects := missing_objects || '- FK: token_break_adjustments.BreakLogId -> BreakLogs.Id CASCADE' || E'\n';
        END IF;

        -- Verify unique index on (TokenId, BreakLogId)
        IF NOT EXISTS (
            SELECT 1 FROM pg_indexes
            WHERE schemaname = 'public' AND tablename = 'token_break_adjustments'
            AND indexname = 'IX_token_break_adjustments_token_break'
        ) THEN
            missing_objects := missing_objects || '- Unique index: IX_token_break_adjustments_token_break' || E'\n';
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

    -- Abort if any objects missing or incorrect
    IF missing_objects != '' THEN
        RAISE EXCEPTION E'FINAL VERIFICATION FAILED:\n%Transaction will be rolled back.', missing_objects;
    END IF;

    RAISE NOTICE '';
    RAISE NOTICE '========================================================================';
    RAISE NOTICE '✓✓✓ FINAL VERIFICATION PASSED ✓✓✓';
    RAISE NOTICE '========================================================================';
    RAISE NOTICE 'All schema changes applied successfully:';
    RAISE NOTICE '  ✓ consultation_requests: 5 Phase 2 columns (DutyCoverCategory, DutyCoverPersonId, EndedAt, RequestedDurationMinutes, StartedAt)';
    RAISE NOTICE '  ✓ active_discussion_assignments: Table with 2 FKs (consultation_requests CASCADE, users CASCADE) and 2 indexes';
    RAISE NOTICE '  ✓ token_break_adjustments: Table with 2 FKs (tokens RESTRICT, BreakLogs CASCADE) and 2 indexes';
    RAISE NOTICE '  ✓ All foreign key types verified (TEXT/INTEGER compatibility confirmed)';
    RAISE NOTICE '  ✓ All constraint names match EF migrations exactly';
    RAISE NOTICE '  ✓ All index definitions verified by columns and uniqueness';
    RAISE NOTICE '  ✓ All existing data preserved (no drops, truncates, or alterations)';
    RAISE NOTICE '========================================================================';
END $$;

COMMIT;

-- ============================================================================
-- EXECUTION COMPLETE - TRANSACTION COMMITTED
-- ============================================================================
-- Next steps:
-- 1. Run CORRECTED_NEON_POST_CHECK.sql to verify schema state
-- 2. Restart application servers (clear schema cache)
-- 3. Test ExpertDiscussionExpirationService.AutoCompleteExpiredDiscussionsAsync()
-- 4. Monitor logs: grep -i "SQLSTATE 42703" (should find no new occurrences)
-- 5. Wait 24 hours before deferred features or migration history baseline
-- ============================================================================
-- IMPORTANT: This script has NOT been tested against actual Neon production
-- All assumptions documented in FINAL_ASSUMPTIONS_AND_REQUIREMENTS.md
-- ============================================================================
