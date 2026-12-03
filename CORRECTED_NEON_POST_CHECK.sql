-- ============================================================================
-- CORRECTED NEON PRODUCTION POST-MIGRATION CHECK
-- ============================================================================
-- Purpose: Verify database state AFTER applying CORRECTED_NEON_IMMEDIATE_FIX.sql
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in Neon SQL Editor or psql
-- Compatibility: Standard SQL (no psql-only commands)
-- ============================================================================

-- Check 1: consultation_requests Phase 2 columns
SELECT 
    'Phase 2 columns verification' AS check_category,
    column_name,
    data_type,
    is_nullable,
    'Phase 2 column exists' as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')
ORDER BY column_name;

-- Count verification for Phase 2 columns
SELECT 
    'Phase 2 columns count' AS check_category,
    COUNT(*) as phase2_columns_found,
    CASE 
        WHEN COUNT(*) = 5 THEN '✅ PASS: All 5 Phase 2 columns exist'
        ELSE '❌ FAIL: Expected 5, found ' || COUNT(*)
    END as verification_status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt');

-- Check 2: active_discussion_assignments table
SELECT 
    'active_discussion_assignments table' AS check_category,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'active_discussion_assignments'
        ) THEN '✅ PASS: Table exists'
        ELSE '❌ FAIL: Table missing'
    END as table_status;

-- active_discussion_assignments columns
SELECT 
    'active_discussion_assignments columns' AS check_category,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'active_discussion_assignments'
ORDER BY ordinal_position;

-- Verify ConsultationRequestId type (CRITICAL)
SELECT 
    'active_discussion_assignments.ConsultationRequestId type' AS check_category,
    data_type,
    CASE 
        WHEN data_type = 'text' THEN '✅ CORRECT: TEXT matches consultation_requests.Id'
        WHEN data_type = 'integer' THEN '❌ ERROR: INTEGER incompatible with consultation_requests.Id'
        ELSE '⚠️ WARNING: Unexpected type'
    END as type_verification
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'active_discussion_assignments'
AND column_name = 'ConsultationRequestId';

-- active_discussion_assignments foreign keys
SELECT 
    'active_discussion_assignments FKs' AS check_category,
    constraint_name,
    'FK exists' as status
FROM information_schema.table_constraints
WHERE constraint_schema = 'public'
AND table_name = 'active_discussion_assignments'
AND constraint_type = 'FOREIGN KEY'
ORDER BY constraint_name;

-- active_discussion_assignments indexes
SELECT 
    'active_discussion_assignments indexes' AS check_category,
    indexname,
    'Index exists' as status
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'active_discussion_assignments'
ORDER BY indexname;

-- Verify active_discussion_assignments constraints count
SELECT 
    'active_discussion_assignments constraints' AS check_category,
    (SELECT COUNT(*) FROM information_schema.table_constraints 
     WHERE constraint_schema = 'public' 
     AND table_name = 'active_discussion_assignments' 
     AND constraint_type = 'FOREIGN KEY') as fk_count,
    (SELECT COUNT(*) FROM pg_indexes 
     WHERE schemaname = 'public' 
     AND tablename = 'active_discussion_assignments') as index_count,
    CASE 
        WHEN (SELECT COUNT(*) FROM information_schema.table_constraints 
              WHERE constraint_schema = 'public' 
              AND table_name = 'active_discussion_assignments' 
              AND constraint_type = 'FOREIGN KEY') = 2
        AND (SELECT COUNT(*) FROM pg_indexes 
             WHERE schemaname = 'public' 
             AND tablename = 'active_discussion_assignments') >= 2
        THEN '✅ PASS: Constraints complete'
        ELSE '❌ FAIL: Missing constraints'
    END as verification_status;

-- Check 3: token_break_adjustments table
SELECT 
    'token_break_adjustments table' AS check_category,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN '✅ PASS: Table exists'
        ELSE '❌ FAIL: Table missing'
    END as table_status;

-- token_break_adjustments columns
SELECT 
    'token_break_adjustments columns' AS check_category,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'token_break_adjustments'
ORDER BY ordinal_position;

-- Verify TokenId type (CRITICAL)
SELECT 
    'token_break_adjustments.TokenId type' AS check_category,
    data_type,
    CASE 
        WHEN data_type = 'text' THEN '✅ CORRECT: TEXT matches tokens.Id'
        WHEN data_type = 'integer' THEN '❌ ERROR: INTEGER incompatible with tokens.Id'
        ELSE '⚠️ WARNING: Unexpected type'
    END as type_verification
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'token_break_adjustments'
AND column_name = 'TokenId';

-- token_break_adjustments foreign keys
SELECT 
    'token_break_adjustments FKs' AS check_category,
    constraint_name,
    'FK exists' as status
FROM information_schema.table_constraints
WHERE constraint_schema = 'public'
AND table_name = 'token_break_adjustments'
AND constraint_type = 'FOREIGN KEY'
ORDER BY constraint_name;

-- token_break_adjustments indexes
SELECT 
    'token_break_adjustments indexes' AS check_category,
    indexname,
    'Index exists' as status
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'token_break_adjustments'
ORDER BY indexname;

-- Verify token_break_adjustments constraints count
SELECT 
    'token_break_adjustments constraints' AS check_category,
    (SELECT COUNT(*) FROM information_schema.table_constraints 
     WHERE constraint_schema = 'public' 
     AND table_name = 'token_break_adjustments' 
     AND constraint_type = 'FOREIGN KEY') as fk_count,
    (SELECT COUNT(*) FROM pg_indexes 
     WHERE schemaname = 'public' 
     AND tablename = 'token_break_adjustments') as index_count,
    CASE 
        WHEN (SELECT COUNT(*) FROM information_schema.table_constraints 
              WHERE constraint_schema = 'public' 
              AND table_name = 'token_break_adjustments' 
              AND constraint_type = 'FOREIGN KEY') = 2
        AND (SELECT COUNT(*) FROM pg_indexes 
             WHERE schemaname = 'public' 
             AND tablename = 'token_break_adjustments') >= 2
        THEN '✅ PASS: Constraints complete'
        ELSE '❌ FAIL: Missing constraints'
    END as verification_status;

-- Check 4: Data integrity (row counts should be unchanged)
SELECT 
    'Data integrity check' AS check_category,
    'consultation_requests' as table_name,
    COUNT(*) as row_count,
    'Should match pre-migration count' as note
FROM consultation_requests
UNION ALL
SELECT 
    'Data integrity check',
    'active_discussion_assignments',
    COUNT(*),
    'Should be 0 (new table)'
FROM active_discussion_assignments
UNION ALL
SELECT 
    'Data integrity check',
    'token_break_adjustments',
    COUNT(*),
    'Should be 0 (new table)'
FROM token_break_adjustments;

-- Check 5: Total table count (should be 20 after migration)
SELECT 
    'Total tables check' AS check_category,
    COUNT(*) as total_tables,
    CASE 
        WHEN COUNT(*) = 20 THEN '✅ PASS: Expected 20 tables'
        ELSE '⚠️ WARNING: Expected 20, found ' || COUNT(*)
    END as verification_status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE';

-- List all tables after migration
SELECT 
    'All tables (after migration)' AS check_category,
    table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- Check 6: StartedAt column verification (the fix for SQLSTATE 42703)
SELECT 
    'StartedAt column check' AS check_category,
    column_name,
    data_type,
    is_nullable,
    '✅ Column exists, SQLSTATE 42703 error should be resolved' as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name = 'StartedAt';

-- Test query that was previously failing
SELECT 
    'StartedAt test query' AS check_category,
    COUNT(*) as total_requests,
    COUNT(*) FILTER (WHERE "StartedAt" IS NOT NULL) as requests_with_started_at,
    '✅ Query succeeded without SQLSTATE 42703' as status
FROM consultation_requests;

-- Check 7: Foreign key relationships detail
SELECT 
    'Foreign key relationships' AS check_category,
    tc.table_name,
    tc.constraint_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.delete_rule,
    'OK' as status
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
    AND rc.constraint_schema = tc.table_schema
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_name IN ('active_discussion_assignments', 'token_break_adjustments')
ORDER BY tc.table_name, tc.constraint_name;

-- FINAL VERDICT
SELECT 
    'FINAL VERDICT' AS verdict_category,
    CASE 
        WHEN (SELECT COUNT(*) FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'consultation_requests' 
              AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')) = 5
        AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments')
        AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments')
        AND (SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments' AND column_name = 'ConsultationRequestId') = 'text'
        AND (SELECT data_type FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'token_break_adjustments' AND column_name = 'TokenId') = 'text'
        THEN '✅ ALL CHECKS PASSED - Migration successful'
        ELSE '❌ SOME CHECKS FAILED - Review results above'
    END as final_status,
    'If all checks passed, restart application and monitor for errors' as next_step;

-- ============================================================================
-- Expected results after CORRECTED_NEON_IMMEDIATE_FIX.sql:
-- ✅ consultation_requests: 23 columns (18 original + 5 Phase 2)
-- ✅ active_discussion_assignments: Table exists, ConsultationRequestId is TEXT
-- ✅ token_break_adjustments: Table exists, TokenId is TEXT
-- ✅ Total tables: 20 (18 original + 2 new)
-- ✅ All existing data preserved (row counts unchanged)
-- ✅ StartedAt column accessible (SQLSTATE 42703 error resolved)
-- ============================================================================
