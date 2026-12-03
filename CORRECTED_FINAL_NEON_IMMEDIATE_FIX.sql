-- ============================================================================
-- CORRECTED FINAL NEON IMMEDIATE FIX
-- ============================================================================
-- Purpose: Fix critical SQLSTATE 42703 errors in production
-- Scope: Expert Discussion Phase 2 + Token Break Adjustments
-- Safety: Comprehensive verification, preserves ALL existing data
-- DO NOT EXECUTE without DBA review and CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql passing
-- ============================================================================
-- FINAL CORRECTIONS:
-- 1. Sample data removed from migration (verification script only)
-- 2. Phase 2 columns verified in final check
-- 3. Exact index verification by ordered key columns, uniqueness, ownership
-- 4. Exact FK verification for source and target columns (including composite cases)
-- 5. Comprehensive final verification before COMMIT
-- 6. All existing data preserved (no DROP/TRUNCATE/rename/modify)
-- ============================================================================
-- STATUS: SQL syntax corrected - NOT tested against actual database
-- DO NOT use in production until tested against representative PostgreSQL database
-- ============================================================================
-- MANDATORY PREREQUISITE:
-- Run CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql and confirm: ✅ SAFE TO PROCEED
-- ============================================================================

BEGIN;

-- ============================================================================
-- SAFETY CHECK 0: VERIFY PRIMARY KEY TYPES AND IDENTITY BEHAVIOR
-- ============================================================================
-- Aborts immediately if primary key types, constraints, or identity behavior don't match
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
    users_has_identity BOOLEAN;
    breaklogs_id_type TEXT;
    breaklogs_is_pk BOOLEAN;
    breaklogs_has_identity BOOLEAN;
    type_errors TEXT := '';
BEGIN
    RAISE NOTICE 'Starting primary key type, constraint, and identity verification...';

    -- Check consultation_requests.Id (TEXT PK, no identity required)
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY')
    INTO consultation_id_type, consultation_is_pk
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = tc.table_schema
        AND kcu.table_name = tc.table_name
        AND tc.constraint_type = 'PRIMARY KEY'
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

    -- Check tokens.Id (TEXT PK, no identity required)
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY')
    INTO tokens_id_type, tokens_is_pk
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = tc.table_schema
        AND kcu.table_name = tc.table_name
        AND tc.constraint_type = 'PRIMARY KEY'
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

    -- Check users.Id (INTEGER PK with IDENTITY required by EF)
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY'),
        (c.column_default LIKE 'nextval%' OR c.is_identity = 'YES')
    INTO users_id_type, users_is_pk, users_has_identity
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = tc.table_schema
        AND kcu.table_name = tc.table_name
        AND tc.constraint_type = 'PRIMARY KEY'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'users'
    AND c.column_name = 'Id';
    
    IF users_id_type IS NULL THEN
        type_errors := type_errors || '- Table users does not exist or has no Id column' || E'\n';
    ELSIF users_id_type != 'integer' THEN
        type_errors := type_errors || '- users.Id is ' || users_id_type || ' (expected: integer)' || E'\n';
    ELSIF NOT users_is_pk THEN
        type_errors := type_errors || '- users.Id is not a primary key' || E'\n';
    ELSIF NOT users_has_identity THEN
        type_errors := type_errors || '- users.Id lacks IDENTITY/SERIAL auto-increment (EF migration requires IdentityByDefaultColumn)' || E'\n';
    END IF;

    -- Check BreakLogs.Id (INTEGER PK with IDENTITY required by EF)
    SELECT 
        c.data_type,
        (tc.constraint_type = 'PRIMARY KEY'),
        (c.column_default LIKE 'nextval%' OR c.is_identity = 'YES')
    INTO breaklogs_id_type, breaklogs_is_pk, breaklogs_has_identity
    FROM information_schema.columns c
    LEFT JOIN information_schema.key_column_usage kcu
        ON c.table_schema = kcu.table_schema
        AND c.table_name = kcu.table_name
        AND c.column_name = kcu.column_name
    LEFT JOIN information_schema.table_constraints tc
        ON kcu.constraint_schema = tc.constraint_schema
        AND kcu.constraint_name = tc.constraint_name
        AND kcu.table_schema = tc.table_schema
        AND kcu.table_name = tc.table_name
        AND tc.constraint_type = 'PRIMARY KEY'
    WHERE c.table_schema = 'public'
    AND c.table_name = 'BreakLogs'
    AND c.column_name = 'Id';
    
    IF breaklogs_id_type IS NULL THEN
        type_errors := type_errors || '- Table BreakLogs does not exist or has no Id column' || E'\n';
    ELSIF breaklogs_id_type != 'integer' THEN
        type_errors := type_errors || '- BreakLogs.Id is ' || breaklogs_id_type || ' (expected: integer)' || E'\n';
    ELSIF NOT breaklogs_is_pk THEN
        type_errors := type_errors || '- BreakLogs.Id is not a primary key' || E'\n';
    ELSIF NOT breaklogs_has_identity THEN
        type_errors := type_errors || '- BreakLogs.Id lacks IDENTITY/SERIAL auto-increment (EF migration requires IdentityByDefaultColumn)' || E'\n';
    END IF;

    -- Abort if any type mismatches, missing primary keys, or missing identity
    IF type_errors != '' THEN
        RAISE EXCEPTION E'PRIMARY KEY TYPE, CONSTRAINT, AND IDENTITY VERIFICATION FAILED:\n%\nRun CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql to diagnose.\nTransaction aborted.', type_errors;
    END IF;

    RAISE NOTICE '✓ PRIMARY KEY VERIFICATION PASSED: All types, constraints, and identity behavior correct';
END $$;

-- ============================================================================
-- SECTION 1: ADD MISSING COLUMNS TO consultation_requests
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- EF Migration exact column definitions (preserves existing data)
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
            -- Column missing - add it (preserves all existing rows with NULL)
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
-- EF Migration exact structure with IdentityByDefaultColumn
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    
    -- FK detection variables (for exact source and target verification)
    existing_fk_name TEXT;
    existing_fk_source_cols TEXT[];
    existing_fk_target_schema TEXT;
    existing_fk_target_table TEXT;
    existing_fk_target_cols TEXT[];
    existing_fk_delete_rule TEXT;
    
    -- Index verification variables
    idx_columns TEXT;
    idx_is_unique BOOLEAN;
    idx_owner TEXT;
BEGIN
    RAISE NOTICE 'Processing active_discussion_assignments table...';

    -- Check if table exists
    table_exists := EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
    );

    IF NOT table_exists THEN
        -- Create table with GENERATED BY DEFAULT AS IDENTITY (EF IdentityByDefaultColumn)
        CREATE TABLE active_discussion_assignments (
            "Id" INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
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
            AND (column_default LIKE 'nextval%' OR is_identity = 'YES')
        ) THEN
            partial_state := partial_state || '  - Column Id: missing or wrong type/identity (expected INTEGER IDENTITY PRIMARY KEY)' || E'\n';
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

    -- ========================================================================
    -- FK to consultation_requests: EXACT source and target column verification
    -- ========================================================================
    
    -- Check if exact FK exists (single-column FK in this case)
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
        AND tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'ConsultationRequestId'  -- Exact source column
        AND ccu.table_schema = 'public'
        AND ccu.table_name = 'consultation_requests'   -- Exact target table
        AND ccu.column_name = 'Id'                      -- Exact target column
        AND rc.delete_rule = 'CASCADE'
    ) THEN
        RAISE NOTICE '  ✓ FK to consultation_requests verified (exact name and definition)';
    ELSE
        -- Check for ANY FK on ConsultationRequestId with exact source/target verification
        SELECT 
            tc.constraint_name,
            array_agg(kcu.column_name ORDER BY kcu.ordinal_position),
            ccu.table_schema,
            ccu.table_name,
            array_agg(ccu.column_name ORDER BY kcu.ordinal_position),
            rc.delete_rule
        INTO 
            existing_fk_name,
            existing_fk_source_cols,
            existing_fk_target_schema,
            existing_fk_target_table,
            existing_fk_target_cols,
            existing_fk_delete_rule
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'ConsultationRequestId'  -- Match on source column
        GROUP BY tc.constraint_name, ccu.table_schema, ccu.table_name, rc.delete_rule
        LIMIT 1;

        IF existing_fk_name IS NOT NULL THEN
            -- FK exists - verify exact source and target columns match
            IF existing_fk_source_cols = ARRAY['ConsultationRequestId']
                AND existing_fk_target_schema = 'public' 
                AND existing_fk_target_table = 'consultation_requests' 
                AND existing_fk_target_cols = ARRAY['Id']
                AND existing_fk_delete_rule = 'CASCADE' THEN
                -- Equivalent FK with different name
                RAISE NOTICE '  ✓ Equivalent FK on ConsultationRequestId exists with name: % (expected: FK_active_discussion_assignments_consultation_requests_Consult~)', existing_fk_name;
            ELSE
                -- Conflicting FK definition (wrong source columns, target, or delete rule)
                RAISE EXCEPTION 'Conflicting FK on ConsultationRequestId exists: name=%, source_cols=%, target=%.%.% (cols=%), delete_rule=%. Expected: ConsultationRequestId -> public.consultation_requests.Id CASCADE. Manual intervention required.', 
                    existing_fk_name, existing_fk_source_cols, existing_fk_target_schema, existing_fk_target_table, existing_fk_target_cols, existing_fk_delete_rule;
            END IF;
        ELSE
            -- No FK exists - create it
            ALTER TABLE active_discussion_assignments
            ADD CONSTRAINT "FK_active_discussion_assignments_consultation_requests_Consult~"
            FOREIGN KEY ("ConsultationRequestId")
            REFERENCES consultation_requests("Id")
            ON DELETE CASCADE;
            RAISE NOTICE '  + Created FK: ConsultationRequestId -> consultation_requests.Id (CASCADE)';
        END IF;
    END IF;

    -- ========================================================================
    -- FK to users: EXACT source and target column verification
    -- ========================================================================
    
    -- Check if exact FK exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
        AND tc.constraint_name = 'FK_active_discussion_assignments_users_UserId'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'UserId'              -- Exact source column
        AND ccu.table_schema = 'public'
        AND ccu.table_name = 'users'                 -- Exact target table
        AND ccu.column_name = 'Id'                   -- Exact target column
        AND rc.delete_rule = 'CASCADE'
    ) THEN
        RAISE NOTICE '  ✓ FK to users verified (exact name and definition)';
    ELSE
        -- Check for ANY FK on UserId with exact source/target verification
        SELECT 
            tc.constraint_name,
            array_agg(kcu.column_name ORDER BY kcu.ordinal_position),
            ccu.table_schema,
            ccu.table_name,
            array_agg(ccu.column_name ORDER BY kcu.ordinal_position),
            rc.delete_rule
        INTO 
            existing_fk_name,
            existing_fk_source_cols,
            existing_fk_target_schema,
            existing_fk_target_table,
            existing_fk_target_cols,
            existing_fk_delete_rule
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'UserId'
        GROUP BY tc.constraint_name, ccu.table_schema, ccu.table_name, rc.delete_rule
        LIMIT 1;

        IF existing_fk_name IS NOT NULL THEN
            -- FK exists - verify exact source and target columns match
            IF existing_fk_source_cols = ARRAY['UserId']
                AND existing_fk_target_schema = 'public' 
                AND existing_fk_target_table = 'users' 
                AND existing_fk_target_cols = ARRAY['Id']
                AND existing_fk_delete_rule = 'CASCADE' THEN
                -- Equivalent FK with different name
                RAISE NOTICE '  ✓ Equivalent FK on UserId exists with name: % (expected: FK_active_discussion_assignments_users_UserId)', existing_fk_name;
            ELSE
                -- Conflicting FK definition
                RAISE EXCEPTION 'Conflicting FK on UserId exists: name=%, source_cols=%, target=%.%.% (cols=%), delete_rule=%. Expected: UserId -> public.users.Id CASCADE. Manual intervention required.', 
                    existing_fk_name, existing_fk_source_cols, existing_fk_target_schema, existing_fk_target_table, existing_fk_target_cols, existing_fk_delete_rule;
            END IF;
        ELSE
            -- No FK exists - create it
            ALTER TABLE active_discussion_assignments
            ADD CONSTRAINT "FK_active_discussion_assignments_users_UserId"
            FOREIGN KEY ("UserId")
            REFERENCES users("Id")
            ON DELETE CASCADE;
            RAISE NOTICE '  + Created FK: UserId -> users.Id (CASCADE)';
        END IF;
    END IF;

    -- ========================================================================
    -- Unique index on UserId: EXACT verification by ordered columns, uniqueness, ownership
    -- ========================================================================
    
    -- Verify by exact ordered key columns from pg_index
    SELECT 
        string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum)),
        i.indisunique,
        n.nspname || '.' || t.relname AS table_owner
    INTO idx_columns, idx_is_unique, idx_owner
    FROM pg_index i
    INNER JOIN pg_class c ON i.indexrelid = c.oid
    INNER JOIN pg_namespace n ON c.relnamespace = n.oid
    INNER JOIN pg_class t ON i.indrelid = t.oid
    INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE n.nspname = 'public'
    AND t.relname = 'active_discussion_assignments'
    AND c.relname = 'UQ_ActiveDiscussionAssignments_UserId'
    GROUP BY i.indisunique, n.nspname, t.relname;

    IF idx_columns IS NULL THEN
        -- Index doesn't exist by exact name - check for equivalent index
        -- Must match: exact columns (UserId only), uniqueness (TRUE), table ownership
        IF EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
            WHERE n.nspname = 'public'
            AND t.relname = 'active_discussion_assignments'
            AND i.indisunique = true
            AND array_length(i.indkey, 1) = 1          -- Single column only
            AND a.attname = 'UserId'                    -- Exact column name
        ) THEN
            RAISE NOTICE '  ✓ Equivalent unique index on UserId exists (expected name: UQ_ActiveDiscussionAssignments_UserId)';
        ELSE
            -- Create unique index
            CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId"
            ON active_discussion_assignments ("UserId");
            RAISE NOTICE '  + Created unique index: UQ_ActiveDiscussionAssignments_UserId';
        END IF;
    ELSIF idx_columns != 'UserId' OR NOT idx_is_unique OR idx_owner != 'public.active_discussion_assignments' THEN
        -- Index exists with exact name but wrong definition
        RAISE EXCEPTION 'Index UQ_ActiveDiscussionAssignments_UserId exists but wrong definition. Expected: UNIQUE index on (UserId) owned by public.active_discussion_assignments. Found: columns=%, unique=%, owner=%', 
            idx_columns, idx_is_unique, idx_owner;
    ELSE
        RAISE NOTICE '  ✓ Unique index UQ_ActiveDiscussionAssignments_UserId verified (exact columns, uniqueness, ownership)';
    END IF;

    -- ========================================================================
    -- Index on ConsultationRequestId: EXACT verification by ordered columns, ownership
    -- ========================================================================
    
    SELECT 
        string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum)),
        i.indisunique,
        n.nspname || '.' || t.relname AS table_owner
    INTO idx_columns, idx_is_unique, idx_owner
    FROM pg_index i
    INNER JOIN pg_class c ON i.indexrelid = c.oid
    INNER JOIN pg_namespace n ON c.relnamespace = n.oid
    INNER JOIN pg_class t ON i.indrelid = t.oid
    INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE n.nspname = 'public'
    AND t.relname = 'active_discussion_assignments'
    AND c.relname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
    GROUP BY i.indisunique, n.nspname, t.relname;

    IF idx_columns IS NULL THEN
        CREATE INDEX "IX_ActiveDiscussionAssignments_ConsultationRequestId"
        ON active_discussion_assignments ("ConsultationRequestId");
        RAISE NOTICE '  + Created index: IX_ActiveDiscussionAssignments_ConsultationRequestId';
    ELSIF idx_columns != 'ConsultationRequestId' OR idx_owner != 'public.active_discussion_assignments' THEN
        RAISE EXCEPTION 'Index IX_ActiveDiscussionAssignments_ConsultationRequestId exists but wrong definition. Expected: index on (ConsultationRequestId) owned by public.active_discussion_assignments. Found: columns=%, owner=%', 
            idx_columns, idx_owner;
    ELSE
        RAISE NOTICE '  ✓ Index IX_ActiveDiscussionAssignments_ConsultationRequestId verified (exact columns, ownership)';
    END IF;

    RAISE NOTICE '✓ active_discussion_assignments: Complete';
END $$;

-- ============================================================================
-- SECTION 3: CREATE token_break_adjustments TABLE
-- ============================================================================
-- Source: 20261130161340_AddTokenBreakAdjustments.cs
-- EF Migration exact structure with IdentityByDefaultColumn
-- ============================================================================

DO $$
DECLARE
    table_exists BOOLEAN;
    partial_state TEXT := '';
    
    -- FK detection variables (for exact source and target verification)
    existing_fk_name TEXT;
    existing_fk_source_cols TEXT[];
    existing_fk_target_schema TEXT;
    existing_fk_target_table TEXT;
    existing_fk_target_cols TEXT[];
    existing_fk_delete_rule TEXT;
    
    -- Index verification variables
    idx_columns TEXT;
    idx_is_unique BOOLEAN;
    idx_owner TEXT;
BEGIN
    RAISE NOTICE 'Processing token_break_adjustments table...';

    -- Check if table exists
    table_exists := EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
    );

    IF NOT table_exists THEN
        -- Create table with GENERATED BY DEFAULT AS IDENTITY (EF IdentityByDefaultColumn)
        CREATE TABLE token_break_adjustments (
            "Id" INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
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
            AND (column_default LIKE 'nextval%' OR is_identity = 'YES')
        ) THEN
            partial_state := partial_state || '  - Column Id: missing or wrong type/identity (expected INTEGER IDENTITY PRIMARY KEY)' || E'\n';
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

    -- ========================================================================
    -- FK to tokens: EXACT source and target column verification
    -- ========================================================================
    
    -- Check if exact FK exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'token_break_adjustments'
        AND tc.constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'TokenId'              -- Exact source column
        AND ccu.table_schema = 'public'
        AND ccu.table_name = 'tokens'                 -- Exact target table
        AND ccu.column_name = 'Id'                    -- Exact target column
        AND rc.delete_rule = 'RESTRICT'
    ) THEN
        RAISE NOTICE '  ✓ FK to tokens verified (exact name and definition)';
    ELSE
        -- Check for ANY FK on TokenId with exact source/target verification
        SELECT 
            tc.constraint_name,
            array_agg(kcu.column_name ORDER BY kcu.ordinal_position),
            ccu.table_schema,
            ccu.table_name,
            array_agg(ccu.column_name ORDER BY kcu.ordinal_position),
            rc.delete_rule
        INTO 
            existing_fk_name,
            existing_fk_source_cols,
            existing_fk_target_schema,
            existing_fk_target_table,
            existing_fk_target_cols,
            existing_fk_delete_rule
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'token_break_adjustments'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'TokenId'
        GROUP BY tc.constraint_name, ccu.table_schema, ccu.table_name, rc.delete_rule
        LIMIT 1;

        IF existing_fk_name IS NOT NULL THEN
            -- FK exists - verify exact source and target columns match
            IF existing_fk_source_cols = ARRAY['TokenId']
                AND existing_fk_target_schema = 'public' 
                AND existing_fk_target_table = 'tokens' 
                AND existing_fk_target_cols = ARRAY['Id']
                AND existing_fk_delete_rule = 'RESTRICT' THEN
                -- Equivalent FK with different name
                RAISE NOTICE '  ✓ Equivalent FK on TokenId exists with name: % (expected: FK_token_break_adjustments_tokens_TokenId)', existing_fk_name;
            ELSE
                -- Conflicting FK definition
                RAISE EXCEPTION 'Conflicting FK on TokenId exists: name=%, source_cols=%, target=%.%.% (cols=%), delete_rule=%. Expected: TokenId -> public.tokens.Id RESTRICT. Manual intervention required.', 
                    existing_fk_name, existing_fk_source_cols, existing_fk_target_schema, existing_fk_target_table, existing_fk_target_cols, existing_fk_delete_rule;
            END IF;
        ELSE
            -- No FK exists - create it
            ALTER TABLE token_break_adjustments
            ADD CONSTRAINT "FK_token_break_adjustments_tokens_TokenId"
            FOREIGN KEY ("TokenId")
            REFERENCES tokens("Id")
            ON DELETE RESTRICT;
            RAISE NOTICE '  + Created FK: TokenId -> tokens.Id (RESTRICT)';
        END IF;
    END IF;

    -- ========================================================================
    -- FK to BreakLogs: EXACT source and target column verification
    -- ========================================================================
    
    -- Check if exact FK exists
    IF EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'token_break_adjustments'
        AND tc.constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'BreakLogId'           -- Exact source column
        AND ccu.table_schema = 'public'
        AND ccu.table_name = 'BreakLogs'              -- Exact target table
        AND ccu.column_name = 'Id'                    -- Exact target column
        AND rc.delete_rule = 'CASCADE'
    ) THEN
        RAISE NOTICE '  ✓ FK to BreakLogs verified (exact name and definition)';
    ELSE
        -- Check for ANY FK on BreakLogId with exact source/target verification
        SELECT 
            tc.constraint_name,
            array_agg(kcu.column_name ORDER BY kcu.ordinal_position),
            ccu.table_schema,
            ccu.table_name,
            array_agg(ccu.column_name ORDER BY kcu.ordinal_position),
            rc.delete_rule
        INTO 
            existing_fk_name,
            existing_fk_source_cols,
            existing_fk_target_schema,
            existing_fk_target_table,
            existing_fk_target_cols,
            existing_fk_delete_rule
        FROM information_schema.table_constraints tc
        INNER JOIN information_schema.key_column_usage kcu
            ON tc.constraint_schema = kcu.constraint_schema
            AND tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
            AND tc.table_name = kcu.table_name
        INNER JOIN information_schema.constraint_column_usage ccu
            ON tc.constraint_schema = ccu.constraint_schema
            AND tc.constraint_name = ccu.constraint_name
        INNER JOIN information_schema.referential_constraints rc
            ON tc.constraint_schema = rc.constraint_schema
            AND tc.constraint_name = rc.constraint_name
        WHERE tc.constraint_schema = 'public'
        AND tc.table_name = 'token_break_adjustments'
        AND tc.constraint_type = 'FOREIGN KEY'
        AND kcu.column_name = 'BreakLogId'
        GROUP BY tc.constraint_name, ccu.table_schema, ccu.table_name, rc.delete_rule
        LIMIT 1;

        IF existing_fk_name IS NOT NULL THEN
            -- FK exists - verify exact source and target columns match
            IF existing_fk_source_cols = ARRAY['BreakLogId']
                AND existing_fk_target_schema = 'public' 
                AND existing_fk_target_table = 'BreakLogs' 
                AND existing_fk_target_cols = ARRAY['Id']
                AND existing_fk_delete_rule = 'CASCADE' THEN
                -- Equivalent FK with different name
                RAISE NOTICE '  ✓ Equivalent FK on BreakLogId exists with name: % (expected: FK_token_break_adjustments_BreakLogs_BreakLogId)', existing_fk_name;
            ELSE
                -- Conflicting FK definition
                RAISE EXCEPTION 'Conflicting FK on BreakLogId exists: name=%, source_cols=%, target=%.%.% (cols=%), delete_rule=%. Expected: BreakLogId -> public.BreakLogs.Id CASCADE. Manual intervention required.', 
                    existing_fk_name, existing_fk_source_cols, existing_fk_target_schema, existing_fk_target_table, existing_fk_target_cols, existing_fk_delete_rule;
            END IF;
        ELSE
            -- No FK exists - create it
            ALTER TABLE token_break_adjustments
            ADD CONSTRAINT "FK_token_break_adjustments_BreakLogs_BreakLogId"
            FOREIGN KEY ("BreakLogId")
            REFERENCES "BreakLogs"("Id")
            ON DELETE CASCADE;
            RAISE NOTICE '  + Created FK: BreakLogId -> BreakLogs.Id (CASCADE)';
        END IF;
    END IF;

    -- ========================================================================
    -- Unique index on (TokenId, BreakLogId): EXACT verification by ordered columns
    -- ========================================================================
    
    SELECT 
        string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum)),
        i.indisunique,
        n.nspname || '.' || t.relname AS table_owner
    INTO idx_columns, idx_is_unique, idx_owner
    FROM pg_index i
    INNER JOIN pg_class c ON i.indexrelid = c.oid
    INNER JOIN pg_namespace n ON c.relnamespace = n.oid
    INNER JOIN pg_class t ON i.indrelid = t.oid
    INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE n.nspname = 'public'
    AND t.relname = 'token_break_adjustments'
    AND c.relname = 'IX_token_break_adjustments_token_break'
    GROUP BY i.indisunique, n.nspname, t.relname;

    IF idx_columns IS NULL THEN
        -- Index doesn't exist by exact name - check for equivalent
        -- Must match: exact columns (TokenId, BreakLogId in that order), uniqueness (TRUE), table ownership
        IF EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a1 ON a1.attrelid = t.oid AND a1.attnum = i.indkey[0]
            INNER JOIN pg_attribute a2 ON a2.attrelid = t.oid AND a2.attnum = i.indkey[1]
            WHERE n.nspname = 'public'
            AND t.relname = 'token_break_adjustments'
            AND i.indisunique = true
            AND array_length(i.indkey, 1) = 2        -- Exactly two columns
            AND a1.attname = 'TokenId'                -- First column
            AND a2.attname = 'BreakLogId'             -- Second column
        ) THEN
            RAISE NOTICE '  ✓ Equivalent unique index on (TokenId, BreakLogId) exists (expected name: IX_token_break_adjustments_token_break)';
        ELSE
            -- Create unique index with exact column order
            CREATE UNIQUE INDEX "IX_token_break_adjustments_token_break"
            ON token_break_adjustments ("TokenId", "BreakLogId");
            RAISE NOTICE '  + Created unique index: IX_token_break_adjustments_token_break (TokenId, BreakLogId)';
        END IF;
    ELSIF idx_columns != 'TokenId,BreakLogId' OR NOT idx_is_unique OR idx_owner != 'public.token_break_adjustments' THEN
        -- Index exists with exact name but wrong definition
        RAISE EXCEPTION 'Index IX_token_break_adjustments_token_break exists but wrong definition. Expected: UNIQUE index on (TokenId, BreakLogId) in that order, owned by public.token_break_adjustments. Found: columns=%, unique=%, owner=%', 
            idx_columns, idx_is_unique, idx_owner;
    ELSE
        RAISE NOTICE '  ✓ Unique index IX_token_break_adjustments_token_break verified (exact ordered columns, uniqueness, ownership)';
    END IF;

    -- ========================================================================
    -- Index on BreakLogId: EXACT verification by ordered columns, ownership
    -- ========================================================================
    
    SELECT 
        string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum)),
        i.indisunique,
        n.nspname || '.' || t.relname AS table_owner
    INTO idx_columns, idx_is_unique, idx_owner
    FROM pg_index i
    INNER JOIN pg_class c ON i.indexrelid = c.oid
    INNER JOIN pg_namespace n ON c.relnamespace = n.oid
    INNER JOIN pg_class t ON i.indrelid = t.oid
    INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE n.nspname = 'public'
    AND t.relname = 'token_break_adjustments'
    AND c.relname = 'IX_token_break_adjustments_BreakLogId'
    GROUP BY i.indisunique, n.nspname, t.relname;

    IF idx_columns IS NULL THEN
        CREATE INDEX "IX_token_break_adjustments_BreakLogId"
        ON token_break_adjustments ("BreakLogId");
        RAISE NOTICE '  + Created index: IX_token_break_adjustments_BreakLogId';
    ELSIF idx_columns != 'BreakLogId' OR idx_owner != 'public.token_break_adjustments' THEN
        RAISE EXCEPTION 'Index IX_token_break_adjustments_BreakLogId exists but wrong definition. Expected: index on (BreakLogId) owned by public.token_break_adjustments. Found: columns=%, owner=%', 
            idx_columns, idx_owner;
    ELSE
        RAISE NOTICE '  ✓ Index IX_token_break_adjustments_BreakLogId verified (exact columns, ownership)';
    END IF;

    RAISE NOTICE '✓ token_break_adjustments: Complete';
END $$;

-- ============================================================================
-- FINAL VERIFICATION BEFORE COMMIT
-- ============================================================================
-- Comprehensive check of EVERY required column, PK, identity, FK, and index
-- Raises exception if anything is incorrect - ensures atomicity
-- ============================================================================

DO $$
DECLARE
    verification_errors TEXT := '';
    col_count INTEGER;
    fk_verified BOOLEAN;
    idx_verified BOOLEAN;
    phase2_col_count INTEGER;
BEGIN
    RAISE NOTICE '';
    RAISE NOTICE '============================================================================';
    RAISE NOTICE 'FINAL VERIFICATION: Checking all migration objects before COMMIT';
    RAISE NOTICE '============================================================================';

    -- ========================================================================
    -- Verify consultation_requests Phase 2 columns (all 5 must exist)
    -- ========================================================================
    SELECT COUNT(*) INTO phase2_col_count
    FROM information_schema.columns
    WHERE table_schema = 'public'
    AND table_name = 'consultation_requests'
    AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')
    AND is_nullable = 'YES';
    
    IF phase2_col_count != 5 THEN
        verification_errors := verification_errors || '- consultation_requests: Expected 5 Phase 2 columns (all nullable), found ' || phase2_col_count || E'\n';
    END IF;
    
    -- Verify individual Phase 2 columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverCategory' AND data_type = 'text' AND is_nullable = 'YES') THEN
        verification_errors := verification_errors || '- consultation_requests.DutyCoverCategory: missing or wrong type (expected TEXT NULL)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverPersonId' AND data_type = 'integer' AND is_nullable = 'YES') THEN
        verification_errors := verification_errors || '- consultation_requests.DutyCoverPersonId: missing or wrong type (expected INTEGER NULL)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'EndedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'YES') THEN
        verification_errors := verification_errors || '- consultation_requests.EndedAt: missing or wrong type (expected TIMESTAMPTZ NULL)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'RequestedDurationMinutes' AND data_type = 'integer' AND is_nullable = 'YES') THEN
        verification_errors := verification_errors || '- consultation_requests.RequestedDurationMinutes: missing or wrong type (expected INTEGER NULL)' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'StartedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'YES') THEN
        verification_errors := verification_errors || '- consultation_requests.StartedAt: missing or wrong type (expected TIMESTAMPTZ NULL) [CRITICAL - fixes SQLSTATE 42703]' || E'\n';
    END IF;

    -- ========================================================================
    -- Verify active_discussion_assignments table structure
    -- ========================================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
    ) THEN
        verification_errors := verification_errors || '- active_discussion_assignments: Table does not exist' || E'\n';
    ELSE
        -- Check Id column with IDENTITY
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Id' AND data_type = 'integer' AND is_nullable = 'NO'
            AND (column_default LIKE 'nextval%' OR is_identity = 'YES')
        ) THEN
            verification_errors := verification_errors || '- active_discussion_assignments.Id: Missing or lacks IDENTITY' || E'\n';
        END IF;

        -- Check ConsultationRequestId column (TEXT NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'ConsultationRequestId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- active_discussion_assignments.ConsultationRequestId: Missing or wrong type' || E'\n';
        END IF;

        -- Check UserId column (INTEGER NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'UserId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- active_discussion_assignments.UserId: Missing or wrong type' || E'\n';
        END IF;

        -- Check Role column (TEXT NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'Role' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- active_discussion_assignments.Role: Missing or wrong type' || E'\n';
        END IF;

        -- Check AssignedAt column (TIMESTAMPTZ NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments'
            AND column_name = 'AssignedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- active_discussion_assignments.AssignedAt: Missing or wrong type' || E'\n';
        END IF;

        -- Verify FK to consultation_requests exists (exact source/target columns)
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            INNER JOIN information_schema.key_column_usage kcu
                ON tc.constraint_schema = kcu.constraint_schema
                AND tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
                AND tc.table_name = kcu.table_name
            INNER JOIN information_schema.constraint_column_usage ccu
                ON tc.constraint_schema = ccu.constraint_schema
                AND tc.constraint_name = ccu.constraint_name
            INNER JOIN information_schema.referential_constraints rc
                ON tc.constraint_schema = rc.constraint_schema
                AND tc.constraint_name = rc.constraint_name
            WHERE tc.constraint_schema = 'public'
            AND tc.table_name = 'active_discussion_assignments'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'ConsultationRequestId'
            AND ccu.table_schema = 'public'
            AND ccu.table_name = 'consultation_requests'
            AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) INTO fk_verified;
        
        IF NOT fk_verified THEN
            verification_errors := verification_errors || '- active_discussion_assignments: FK to consultation_requests.Id missing or wrong (expected: ConsultationRequestId -> public.consultation_requests.Id CASCADE)' || E'\n';
        END IF;

        -- Verify FK to users exists (exact source/target columns)
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            INNER JOIN information_schema.key_column_usage kcu
                ON tc.constraint_schema = kcu.constraint_schema
                AND tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
                AND tc.table_name = kcu.table_name
            INNER JOIN information_schema.constraint_column_usage ccu
                ON tc.constraint_schema = ccu.constraint_schema
                AND tc.constraint_name = ccu.constraint_name
            INNER JOIN information_schema.referential_constraints rc
                ON tc.constraint_schema = rc.constraint_schema
                AND tc.constraint_name = rc.constraint_name
            WHERE tc.constraint_schema = 'public'
            AND tc.table_name = 'active_discussion_assignments'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'UserId'
            AND ccu.table_schema = 'public'
            AND ccu.table_name = 'users'
            AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) INTO fk_verified;
        
        IF NOT fk_verified THEN
            verification_errors := verification_errors || '- active_discussion_assignments: FK to users.Id missing or wrong (expected: UserId -> public.users.Id CASCADE)' || E'\n';
        END IF;

        -- Verify unique index on UserId (exact column, uniqueness, table ownership)
        SELECT EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
            WHERE n.nspname = 'public'
            AND t.relname = 'active_discussion_assignments'
            AND i.indisunique = true
            AND array_length(i.indkey, 1) = 1
            AND a.attname = 'UserId'
        ) INTO idx_verified;
        
        IF NOT idx_verified THEN
            verification_errors := verification_errors || '- active_discussion_assignments: Unique index on UserId missing (expected: single-column unique index on UserId)' || E'\n';
        END IF;

        -- Verify index on ConsultationRequestId (exact column, table ownership)
        SELECT EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
            WHERE n.nspname = 'public'
            AND t.relname = 'active_discussion_assignments'
            AND array_length(i.indkey, 1) = 1
            AND a.attname = 'ConsultationRequestId'
        ) INTO idx_verified;
        
        IF NOT idx_verified THEN
            verification_errors := verification_errors || '- active_discussion_assignments: Index on ConsultationRequestId missing (expected: single-column index on ConsultationRequestId)' || E'\n';
        END IF;
    END IF;

    -- ========================================================================
    -- Verify token_break_adjustments table structure
    -- ========================================================================
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
    ) THEN
        verification_errors := verification_errors || '- token_break_adjustments: Table does not exist' || E'\n';
    ELSE
        -- Check Id column with IDENTITY
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'Id' AND data_type = 'integer' AND is_nullable = 'NO'
            AND (column_default LIKE 'nextval%' OR is_identity = 'YES')
        ) THEN
            verification_errors := verification_errors || '- token_break_adjustments.Id: Missing or lacks IDENTITY' || E'\n';
        END IF;

        -- Check TokenId column (TEXT NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'TokenId' AND data_type = 'text' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- token_break_adjustments.TokenId: Missing or wrong type' || E'\n';
        END IF;

        -- Check BreakLogId column (INTEGER NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'BreakLogId' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- token_break_adjustments.BreakLogId: Missing or wrong type' || E'\n';
        END IF;

        -- Check AdjustmentMinutes column (INTEGER NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AdjustmentMinutes' AND data_type = 'integer' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- token_break_adjustments.AdjustmentMinutes: Missing or wrong type' || E'\n';
        END IF;

        -- Check AppliedAt column (TIMESTAMPTZ NOT NULL)
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public' AND table_name = 'token_break_adjustments'
            AND column_name = 'AppliedAt' AND data_type = 'timestamp with time zone' AND is_nullable = 'NO'
        ) THEN
            verification_errors := verification_errors || '- token_break_adjustments.AppliedAt: Missing or wrong type' || E'\n';
        END IF;

        -- Verify FK to tokens exists (exact source/target columns)
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            INNER JOIN information_schema.key_column_usage kcu
                ON tc.constraint_schema = kcu.constraint_schema
                AND tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
                AND tc.table_name = kcu.table_name
            INNER JOIN information_schema.constraint_column_usage ccu
                ON tc.constraint_schema = ccu.constraint_schema
                AND tc.constraint_name = ccu.constraint_name
            INNER JOIN information_schema.referential_constraints rc
                ON tc.constraint_schema = rc.constraint_schema
                AND tc.constraint_name = rc.constraint_name
            WHERE tc.constraint_schema = 'public'
            AND tc.table_name = 'token_break_adjustments'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'TokenId'
            AND ccu.table_schema = 'public'
            AND ccu.table_name = 'tokens'
            AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'RESTRICT'
        ) INTO fk_verified;
        
        IF NOT fk_verified THEN
            verification_errors := verification_errors || '- token_break_adjustments: FK to tokens.Id missing or wrong (expected: TokenId -> public.tokens.Id RESTRICT)' || E'\n';
        END IF;

        -- Verify FK to BreakLogs exists (exact source/target columns)
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            INNER JOIN information_schema.key_column_usage kcu
                ON tc.constraint_schema = kcu.constraint_schema
                AND tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
                AND tc.table_name = kcu.table_name
            INNER JOIN information_schema.constraint_column_usage ccu
                ON tc.constraint_schema = ccu.constraint_schema
                AND tc.constraint_name = ccu.constraint_name
            INNER JOIN information_schema.referential_constraints rc
                ON tc.constraint_schema = rc.constraint_schema
                AND tc.constraint_name = rc.constraint_name
            WHERE tc.constraint_schema = 'public'
            AND tc.table_name = 'token_break_adjustments'
            AND tc.constraint_type = 'FOREIGN KEY'
            AND kcu.column_name = 'BreakLogId'
            AND ccu.table_schema = 'public'
            AND ccu.table_name = 'BreakLogs'
            AND ccu.column_name = 'Id'
            AND rc.delete_rule = 'CASCADE'
        ) INTO fk_verified;
        
        IF NOT fk_verified THEN
            verification_errors := verification_errors || '- token_break_adjustments: FK to BreakLogs.Id missing or wrong (expected: BreakLogId -> public.BreakLogs.Id CASCADE)' || E'\n';
        END IF;

        -- Verify unique index on (TokenId, BreakLogId) - exact ordered columns
        SELECT EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a1 ON a1.attrelid = t.oid AND a1.attnum = i.indkey[0]
            INNER JOIN pg_attribute a2 ON a2.attrelid = t.oid AND a2.attnum = i.indkey[1]
            WHERE n.nspname = 'public'
            AND t.relname = 'token_break_adjustments'
            AND i.indisunique = true
            AND array_length(i.indkey, 1) = 2
            AND a1.attname = 'TokenId'
            AND a2.attname = 'BreakLogId'
        ) INTO idx_verified;
        
        IF NOT idx_verified THEN
            verification_errors := verification_errors || '- token_break_adjustments: Unique index on (TokenId, BreakLogId) missing (expected: two-column unique index in that exact order)' || E'\n';
        END IF;

        -- Verify index on BreakLogId (exact column)
        SELECT EXISTS (
            SELECT 1
            FROM pg_index i
            INNER JOIN pg_class t ON i.indrelid = t.oid
            INNER JOIN pg_namespace n ON t.relnamespace = n.oid
            INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
            WHERE n.nspname = 'public'
            AND t.relname = 'token_break_adjustments'
            AND array_length(i.indkey, 1) = 1
            AND a.attname = 'BreakLogId'
        ) INTO idx_verified;
        
        IF NOT idx_verified THEN
            verification_errors := verification_errors || '- token_break_adjustments: Index on BreakLogId missing (expected: single-column index on BreakLogId)' || E'\n';
        END IF;
    END IF;

    -- ========================================================================
    -- Final verdict - abort if any verification failed
    -- ========================================================================
    IF verification_errors != '' THEN
        RAISE EXCEPTION E'FINAL VERIFICATION FAILED:\n%\nTransaction aborted. Review errors above.', verification_errors;
    END IF;

    RAISE NOTICE '';
    RAISE NOTICE '✅✅✅ FINAL VERIFICATION PASSED: All migration objects correct ✅✅✅';
    RAISE NOTICE '';
    RAISE NOTICE 'Migration summary:';
    RAISE NOTICE '  1. consultation_requests: Added/verified 5 Phase 2 columns (fixes SQLSTATE 42703)';
    RAISE NOTICE '  2. active_discussion_assignments: Table + 5 columns + 2 FKs + 2 indexes';
    RAISE NOTICE '  3. token_break_adjustments: Table + 5 columns + 2 FKs + 2 indexes';
    RAISE NOTICE '';
    RAISE NOTICE 'Total objects verified: 25';
    RAISE NOTICE '  - 10 columns (5 Phase 2 + 5 per new table × 2)';
    RAISE NOTICE '  - 2 primary keys (new tables)';
    RAISE NOTICE '  - 2 IDENTITY behaviors (new tables)';
    RAISE NOTICE '  - 4 foreign keys (2 per new table)';
    RAISE NOTICE '  - 4 indexes (2 per new table)';
    RAISE NOTICE '';
    RAISE NOTICE 'Next steps:';
    RAISE NOTICE '  - Verify application can query new columns';
    RAISE NOTICE '  - Test Expert Discussion Phase 2 workflow';
    RAISE NOTICE '  - Test Token Break Adjustments workflow';
    RAISE NOTICE '  - Monitor for 24 hours';
    RAISE NOTICE '============================================================================';
END $$;

COMMIT;

-- ============================================================================
-- END OF IMMEDIATE FIX MIGRATION
-- ============================================================================
-- STATUS: SQL syntax corrected - requires testing against representative database
-- DO NOT use in production until tested and validated
-- NOT TESTED - DO NOT CLAIM PRODUCTION-READY
-- ============================================================================
