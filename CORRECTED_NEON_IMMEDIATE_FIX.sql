-- ============================================================================
-- CORRECTED NEON PRODUCTION IMMEDIATE FIX
-- ============================================================================
-- Purpose: Fix critical SQLSTATE 42703 errors in production
-- Scope: Expert Discussion Phase 2 + Token Break Adjustments
-- Safety: Idempotent, transactional, preserves all existing data
-- DO NOT EXECUTE without DBA review and type verification
-- ============================================================================
-- CRITICAL CORRECTIONS FROM ORIGINAL:
-- 1. ConsultationRequestId: TEXT (not INTEGER) - matches consultation_requests.Id
-- 2. TokenId: TEXT (not INTEGER) - matches tokens.Id
-- 3. FK constraint names: Exact EF-generated names with ~ truncation
-- 4. All column types verified against EF migrations
-- ============================================================================
-- PREREQUISITE: Run NEON_TYPE_VERIFICATION.sql first and confirm all types correct
-- ============================================================================

BEGIN;

-- ============================================================================
-- SECTION 1: ADD MISSING COLUMNS TO consultation_requests
-- ============================================================================
-- Addresses: ExpertDiscussionExpirationService.cs line 55 StartedAt error
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- ============================================================================

DO $$
BEGIN
    -- Add DutyCoverCategory column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'DutyCoverCategory'
    ) THEN
        ALTER TABLE consultation_requests 
        ADD COLUMN "DutyCoverCategory" TEXT NULL;
        RAISE NOTICE 'Added column DutyCoverCategory to consultation_requests';
    ELSE
        RAISE NOTICE 'Column DutyCoverCategory already exists in consultation_requests';
    END IF;

    -- Add DutyCoverPersonId column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'DutyCoverPersonId'
    ) THEN
        ALTER TABLE consultation_requests 
        ADD COLUMN "DutyCoverPersonId" INTEGER NULL;
        RAISE NOTICE 'Added column DutyCoverPersonId to consultation_requests';
    ELSE
        RAISE NOTICE 'Column DutyCoverPersonId already exists in consultation_requests';
    END IF;

    -- Add EndedAt column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'EndedAt'
    ) THEN
        ALTER TABLE consultation_requests 
        ADD COLUMN "EndedAt" TIMESTAMP WITH TIME ZONE NULL;
        RAISE NOTICE 'Added column EndedAt to consultation_requests';
    ELSE
        RAISE NOTICE 'Column EndedAt already exists in consultation_requests';
    END IF;

    -- Add RequestedDurationMinutes column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'RequestedDurationMinutes'
    ) THEN
        ALTER TABLE consultation_requests 
        ADD COLUMN "RequestedDurationMinutes" INTEGER NULL;
        RAISE NOTICE 'Added column RequestedDurationMinutes to consultation_requests';
    ELSE
        RAISE NOTICE 'Column RequestedDurationMinutes already exists in consultation_requests';
    END IF;

    -- Add StartedAt column if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'StartedAt'
    ) THEN
        ALTER TABLE consultation_requests 
        ADD COLUMN "StartedAt" TIMESTAMP WITH TIME ZONE NULL;
        RAISE NOTICE 'Added column StartedAt to consultation_requests';
    ELSE
        RAISE NOTICE 'Column StartedAt already exists in consultation_requests';
    END IF;
END $$;

-- ============================================================================
-- SECTION 2: CREATE active_discussion_assignments TABLE
-- ============================================================================
-- Source: 20261201132227_AddExpertDiscussionPhase2.cs
-- Dependencies: consultation_requests(Id TEXT), users(Id INTEGER)
-- CRITICAL: ConsultationRequestId is TEXT to match consultation_requests.Id
-- ============================================================================

DO $$
BEGIN
    -- Create table if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'active_discussion_assignments'
    ) THEN
        CREATE TABLE active_discussion_assignments (
            "Id" SERIAL PRIMARY KEY,
            "ConsultationRequestId" TEXT NOT NULL,  -- ✅ TEXT matches consultation_requests.Id
            "UserId" INTEGER NOT NULL,
            "Role" TEXT NOT NULL,
            "AssignedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE 'Created table active_discussion_assignments';
    ELSE
        RAISE NOTICE 'Table active_discussion_assignments already exists';
    END IF;

    -- Verify/create foreign key to consultation_requests
    -- ✅ Uses exact EF-generated constraint name with ~ truncation
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
        AND table_name = 'active_discussion_assignments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
            ALTER TABLE active_discussion_assignments
            ADD CONSTRAINT "FK_active_discussion_assignments_consultation_requests_Consult~"
            FOREIGN KEY ("ConsultationRequestId")
            REFERENCES consultation_requests("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint to consultation_requests';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: active_discussion_assignments table missing';
        END IF;
    END IF;

    -- Verify/create foreign key to users
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_active_discussion_assignments_users_UserId'
        AND table_name = 'active_discussion_assignments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
            ALTER TABLE active_discussion_assignments
            ADD CONSTRAINT "FK_active_discussion_assignments_users_UserId"
            FOREIGN KEY ("UserId")
            REFERENCES users("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint to users';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: active_discussion_assignments table missing';
        END IF;
    END IF;

    -- Verify/create unique index on UserId
    -- ✅ Uses exact EF-generated index name
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'UQ_ActiveDiscussionAssignments_UserId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
            CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId"
            ON active_discussion_assignments ("UserId");
            RAISE NOTICE 'Created unique index UQ_ActiveDiscussionAssignments_UserId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: active_discussion_assignments table missing';
        END IF;
    END IF;

    -- Verify/create index on ConsultationRequestId
    -- ✅ Uses exact EF-generated index name
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'active_discussion_assignments'
        AND indexname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
            CREATE INDEX "IX_ActiveDiscussionAssignments_ConsultationRequestId"
            ON active_discussion_assignments ("ConsultationRequestId");
            RAISE NOTICE 'Created index IX_ActiveDiscussionAssignments_ConsultationRequestId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: active_discussion_assignments table missing';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- SECTION 3: CREATE token_break_adjustments TABLE
-- ============================================================================
-- Source: 20261130161340_AddTokenBreakAdjustments.cs
-- Dependencies: tokens(Id TEXT), BreakLogs(Id INTEGER)
-- CRITICAL: TokenId is TEXT to match tokens.Id
-- ============================================================================

DO $$
BEGIN
    -- Create table if not exists
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'token_break_adjustments'
    ) THEN
        CREATE TABLE token_break_adjustments (
            "Id" SERIAL PRIMARY KEY,
            "TokenId" TEXT NOT NULL,  -- ✅ TEXT matches tokens.Id
            "BreakLogId" INTEGER NOT NULL,
            "AdjustmentMinutes" INTEGER NOT NULL,
            "AppliedAt" TIMESTAMP WITH TIME ZONE NOT NULL
        );
        RAISE NOTICE 'Created table token_break_adjustments';
    ELSE
        RAISE NOTICE 'Table token_break_adjustments already exists';
    END IF;

    -- Verify/create foreign key to tokens (RESTRICT delete behavior)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_token_break_adjustments_tokens_TokenId'
        AND table_name = 'token_break_adjustments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
            ALTER TABLE token_break_adjustments
            ADD CONSTRAINT "FK_token_break_adjustments_tokens_TokenId"
            FOREIGN KEY ("TokenId")
            REFERENCES tokens("Id")
            ON DELETE RESTRICT;
            RAISE NOTICE 'Added FK constraint to tokens';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: token_break_adjustments table missing';
        END IF;
    END IF;

    -- Verify/create foreign key to BreakLogs (CASCADE delete behavior)
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_schema = 'public' 
        AND constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId'
        AND table_name = 'token_break_adjustments'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
            ALTER TABLE token_break_adjustments
            ADD CONSTRAINT "FK_token_break_adjustments_BreakLogs_BreakLogId"
            FOREIGN KEY ("BreakLogId")
            REFERENCES "BreakLogs"("Id")
            ON DELETE CASCADE;
            RAISE NOTICE 'Added FK constraint to BreakLogs';
        ELSE
            RAISE EXCEPTION 'Cannot add FK: token_break_adjustments table missing';
        END IF;
    END IF;

    -- Verify/create unique index on TokenId + BreakLogId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_token_break'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
            CREATE UNIQUE INDEX "IX_token_break_adjustments_token_break"
            ON token_break_adjustments ("TokenId", "BreakLogId");
            RAISE NOTICE 'Created unique index IX_token_break_adjustments_token_break';
        ELSE
            RAISE EXCEPTION 'Cannot create index: token_break_adjustments table missing';
        END IF;
    END IF;

    -- Verify/create index on BreakLogId
    IF NOT EXISTS (
        SELECT 1 FROM pg_indexes 
        WHERE schemaname = 'public' 
        AND tablename = 'token_break_adjustments'
        AND indexname = 'IX_token_break_adjustments_BreakLogId'
    ) THEN
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
            CREATE INDEX "IX_token_break_adjustments_BreakLogId"
            ON token_break_adjustments ("BreakLogId");
            RAISE NOTICE 'Created index IX_token_break_adjustments_BreakLogId';
        ELSE
            RAISE EXCEPTION 'Cannot create index: token_break_adjustments table missing';
        END IF;
    END IF;
END $$;

-- ============================================================================
-- SECTION 4: VERIFICATION
-- ============================================================================
-- Verify all expected schema objects exist before committing
-- Any failure will abort the transaction
-- ============================================================================

DO $$
DECLARE
    missing_objects TEXT := '';
BEGIN
    -- Verify consultation_requests columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverCategory') THEN
        missing_objects := missing_objects || '- consultation_requests.DutyCoverCategory' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverPersonId') THEN
        missing_objects := missing_objects || '- consultation_requests.DutyCoverPersonId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'EndedAt') THEN
        missing_objects := missing_objects || '- consultation_requests.EndedAt' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'RequestedDurationMinutes') THEN
        missing_objects := missing_objects || '- consultation_requests.RequestedDurationMinutes' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'StartedAt') THEN
        missing_objects := missing_objects || '- consultation_requests.StartedAt' || E'\n';
    END IF;

    -- Verify active_discussion_assignments table
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments') THEN
        missing_objects := missing_objects || '- Table: active_discussion_assignments' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~') THEN
        missing_objects := missing_objects || '- FK: active_discussion_assignments -> consultation_requests' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_active_discussion_assignments_users_UserId') THEN
        missing_objects := missing_objects || '- FK: active_discussion_assignments -> users' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'active_discussion_assignments' AND indexname = 'UQ_ActiveDiscussionAssignments_UserId') THEN
        missing_objects := missing_objects || '- Index: UQ_ActiveDiscussionAssignments_UserId' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'active_discussion_assignments' AND indexname = 'IX_ActiveDiscussionAssignments_ConsultationRequestId') THEN
        missing_objects := missing_objects || '- Index: IX_ActiveDiscussionAssignments_ConsultationRequestId' || E'\n';
    END IF;

    -- Verify token_break_adjustments table
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments') THEN
        missing_objects := missing_objects || '- Table: token_break_adjustments' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_token_break_adjustments_tokens_TokenId') THEN
        missing_objects := missing_objects || '- FK: token_break_adjustments -> tokens' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_schema = 'public' AND constraint_name = 'FK_token_break_adjustments_BreakLogs_BreakLogId') THEN
        missing_objects := missing_objects || '- FK: token_break_adjustments -> BreakLogs' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'token_break_adjustments' AND indexname = 'IX_token_break_adjustments_token_break') THEN
        missing_objects := missing_objects || '- Index: IX_token_break_adjustments_token_break' || E'\n';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'token_break_adjustments' AND indexname = 'IX_token_break_adjustments_BreakLogId') THEN
        missing_objects := missing_objects || '- Index: IX_token_break_adjustments_BreakLogId' || E'\n';
    END IF;

    -- Raise exception if any objects missing
    IF missing_objects <> '' THEN
        RAISE EXCEPTION E'VERIFICATION FAILED - Missing schema objects:\n%\nTransaction will be rolled back.', missing_objects;
    END IF;

    RAISE NOTICE 'VERIFICATION PASSED - All schema objects created successfully';
END $$;

COMMIT;

-- ============================================================================
-- EXECUTION COMPLETE
-- ============================================================================
-- Next steps:
-- 1. Run CORRECTED_NEON_POST_CHECK.sql to verify schema integrity
-- 2. Test ExpertDiscussionExpirationService.cs functionality
-- 3. Monitor application logs for SQLSTATE 42703 errors
-- 4. Consider applying MIGRATION_HISTORY_BASELINE_PLAN.md (revised)
-- ============================================================================
