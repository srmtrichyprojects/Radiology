-- ============================================================================
-- NEON PRODUCTION POST-MIGRATION CHECK
-- ============================================================================
-- Purpose: Verify database state AFTER applying NEON_IMMEDIATE_FIX.sql
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in psql or database client, verify all checks pass
-- ============================================================================

\echo '============================================================================'
\echo 'NEON PRODUCTION POST-MIGRATION CHECK'
\echo 'Database: neondb, Schema: public'
\echo 'Target: Verify NEON_IMMEDIATE_FIX.sql applied successfully'
\echo '============================================================================'
\echo ''

-- ============================================================================
-- CHECK 1: consultation_requests Phase 2 Columns
-- ============================================================================
\echo '--- CHECK 1: consultation_requests Phase 2 Columns ---'
SELECT 
    column_name,
    data_type,
    is_nullable,
    CASE 
        WHEN column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')
        THEN 'OK: Phase 2 column exists'
        ELSE 'Existing column'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt')
ORDER BY column_name;

\echo ''
\echo 'Verification: All 5 Phase 2 columns should be present'
SELECT 
    COUNT(*) as phase2_columns_found,
    CASE 
        WHEN COUNT(*) = 5 THEN 'PASS: All 5 Phase 2 columns exist'
        ELSE 'FAIL: Expected 5, found ' || COUNT(*)
    END as verification_status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt');

\echo ''

-- ============================================================================
-- CHECK 2: active_discussion_assignments Table
-- ============================================================================
\echo '--- CHECK 2: active_discussion_assignments Table ---'
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'active_discussion_assignments'
        ) THEN 'PASS: Table exists'
        ELSE 'FAIL: Table missing'
    END as table_status;

\echo ''
\echo 'Columns:'
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'active_discussion_assignments'
ORDER BY ordinal_position;

\echo ''
\echo 'Foreign Keys:'
SELECT 
    constraint_name,
    'FK exists' as status
FROM information_schema.table_constraints
WHERE constraint_schema = 'public'
AND table_name = 'active_discussion_assignments'
AND constraint_type = 'FOREIGN KEY';

\echo ''
\echo 'Indexes:'
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'active_discussion_assignments'
ORDER BY indexname;

\echo ''
\echo 'Verification: Expected 2 FKs and 2 indexes'
SELECT 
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
        THEN 'PASS: Constraints complete'
        ELSE 'FAIL: Missing constraints'
    END as verification_status;

\echo ''

-- ============================================================================
-- CHECK 3: token_break_adjustments Table
-- ============================================================================
\echo '--- CHECK 3: token_break_adjustments Table ---'
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN 'PASS: Table exists'
        ELSE 'FAIL: Table missing'
    END as table_status;

\echo ''
\echo 'Columns:'
SELECT 
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'token_break_adjustments'
ORDER BY ordinal_position;

\echo ''
\echo 'Foreign Keys:'
SELECT 
    constraint_name,
    'FK exists' as status
FROM information_schema.table_constraints
WHERE constraint_schema = 'public'
AND table_name = 'token_break_adjustments'
AND constraint_type = 'FOREIGN KEY';

\echo ''
\echo 'Indexes:'
SELECT 
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename = 'token_break_adjustments'
ORDER BY indexname;

\echo ''
\echo 'Verification: Expected 2 FKs and 2 indexes'
SELECT 
    (SELECT COUNT(*) FROM information_schema.table_constraints 
     WHERE constraint_schema = 'public' 
     AND table_name = 'token_break_adjustments' 
     AND constraint_type = 'FOREIGN KEY') as fk_count,
    (SELECT COUNT(*) FROM pg_indexes 
     WHERE schemaname = 'public' 
     AND tablename = 'token_break_adjustments') >= 2 as has_indexes,
    CASE 
        WHEN (SELECT COUNT(*) FROM information_schema.table_constraints 
              WHERE constraint_schema = 'public' 
              AND table_name = 'token_break_adjustments' 
              AND constraint_type = 'FOREIGN KEY') = 2
        AND (SELECT COUNT(*) FROM pg_indexes 
             WHERE schemaname = 'public' 
             AND tablename = 'token_break_adjustments') >= 2
        THEN 'PASS: Constraints complete'
        ELSE 'FAIL: Missing constraints'
    END as verification_status;

\echo ''

-- ============================================================================
-- CHECK 4: Data Integrity After Migration
-- ============================================================================
\echo '--- CHECK 4: Data Integrity (Row Counts) ---'
SELECT 
    'consultation_requests' as table_name,
    COUNT(*) as row_count,
    'Should match pre-migration count' as note
FROM consultation_requests
UNION ALL
SELECT 
    'active_discussion_assignments' as table_name,
    COUNT(*) as row_count,
    'Should be 0 (new table)' as note
FROM active_discussion_assignments
UNION ALL
SELECT 
    'token_break_adjustments' as table_name,
    COUNT(*) as row_count,
    'Should be 0 (new table)' as note
FROM token_break_adjustments;

\echo ''

-- ============================================================================
-- CHECK 5: Total Table Count
-- ============================================================================
\echo '--- CHECK 5: Total Tables (Expected: 20) ---'
SELECT 
    COUNT(*) as total_tables,
    CASE 
        WHEN COUNT(*) = 20 THEN 'PASS: Expected 20 tables'
        ELSE 'WARNING: Expected 20, found ' || COUNT(*)
    END as verification_status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE';

\echo ''
\echo 'All tables:'
SELECT 
    table_name
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

\echo ''

-- ============================================================================
-- CHECK 6: Specific Verification for StartedAt Column
-- ============================================================================
\echo '--- CHECK 6: StartedAt Column (Fix for SQLSTATE 42703 error) ---'
SELECT 
    column_name,
    data_type,
    is_nullable,
    CASE 
        WHEN column_name = 'StartedAt' THEN 'PASS: Column exists, error should be resolved'
        ELSE 'Column found'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name = 'StartedAt';

\echo ''
\echo 'Test query (should not fail with SQLSTATE 42703):'
SELECT 
    COUNT(*) as requests_with_started_at,
    COUNT(*) FILTER (WHERE "StartedAt" IS NOT NULL) as non_null_started_at
FROM consultation_requests;

\echo ''

-- ============================================================================
-- CHECK 7: Foreign Key Relationships
-- ============================================================================
\echo '--- CHECK 7: Foreign Key Relationships ---'
SELECT 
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

\echo ''

-- ============================================================================
-- FINAL SUMMARY
-- ============================================================================
\echo '============================================================================'
\echo 'POST-MIGRATION CHECK SUMMARY'
\echo '============================================================================'
\echo 'Expected results after NEON_IMMEDIATE_FIX.sql:'
\echo '  ✓ consultation_requests: 23 columns (18 original + 5 Phase 2)'
\echo '  ✓ active_discussion_assignments: Table exists with 5 columns, 2 FKs, 2 indexes'
\echo '  ✓ token_break_adjustments: Table exists with 5 columns, 2 FKs, 2 indexes'
\echo '  ✓ Total tables: 20 (18 original + 2 new)'
\echo '  ✓ All existing data preserved (row counts unchanged)'
\echo '  ✓ StartedAt column accessible (SQLSTATE 42703 error resolved)'
\echo ''
\echo 'If all checks pass:'
\echo '  - Test ExpertDiscussionExpirationService.AutoCompleteExpiredDiscussionsAsync()'
\echo '  - Monitor application logs for SQLSTATE 42703 errors'
\echo '  - Proceed with MIGRATION_HISTORY_BASELINE_PLAN.md'
\echo ''
\echo 'If any checks fail:'
\echo '  - Review NEON_RECOVERY_PLAN.md'
\echo '  - Contact DBA before making further changes'
\echo '============================================================================'
