-- ============================================================================
-- NEON PRODUCTION PRE-MIGRATION CHECK
-- ============================================================================
-- Purpose: Verify database state BEFORE applying NEON_IMMEDIATE_FIX.sql
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in psql or database client, review output before migration
-- ============================================================================

\echo '============================================================================'
\echo 'NEON PRODUCTION PRE-MIGRATION CHECK'
\echo 'Database: neondb, Schema: public'
\echo 'Target: Verify state before NEON_IMMEDIATE_FIX.sql'
\echo '============================================================================'
\echo ''

-- ============================================================================
-- CHECK 1: Migration History Status
-- ============================================================================
\echo '--- CHECK 1: Migration History Status ---'
SELECT 
    COUNT(*) as migration_count,
    CASE 
        WHEN COUNT(*) = 0 THEN 'WARNING: Empty migration history'
        ELSE 'OK: Migrations recorded'
    END as status
FROM "__EFMigrationsHistory";

\echo ''
\echo 'Latest 5 migrations (if any):'
SELECT 
    "MigrationId",
    "ProductVersion"
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId" DESC
LIMIT 5;

\echo ''

-- ============================================================================
-- CHECK 2: consultation_requests Table Status
-- ============================================================================
\echo '--- CHECK 2: consultation_requests Columns ---'
SELECT 
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
ORDER BY ordinal_position;

\echo ''
\echo 'Missing Phase 2 columns (expected: 5):'
SELECT 
    missing_column,
    'MISSING' as status
FROM (
    VALUES 
        ('DutyCoverCategory'),
        ('DutyCoverPersonId'),
        ('EndedAt'),
        ('RequestedDurationMinutes'),
        ('StartedAt')
) AS expected(missing_column)
WHERE NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_schema = 'public' 
    AND table_name = 'consultation_requests' 
    AND column_name = expected.missing_column
);

\echo ''
\echo 'consultation_requests row count:'
SELECT COUNT(*) as total_requests FROM consultation_requests;

\echo ''

-- ============================================================================
-- CHECK 3: active_discussion_assignments Table Status
-- ============================================================================
\echo '--- CHECK 3: active_discussion_assignments Table ---'
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'active_discussion_assignments'
        ) THEN 'EXISTS'
        ELSE 'MISSING (expected before migration)'
    END as table_status;

\echo ''

-- ============================================================================
-- CHECK 4: token_break_adjustments Table Status
-- ============================================================================
\echo '--- CHECK 4: token_break_adjustments Table ---'
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN 'EXISTS'
        ELSE 'MISSING (expected before migration)'
    END as table_status;

\echo ''

-- ============================================================================
-- CHECK 5: Dependent Tables Verification
-- ============================================================================
\echo '--- CHECK 5: Dependent Tables (must exist) ---'
SELECT 
    'consultation_requests' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'consultation_requests')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END as status
UNION ALL
SELECT 
    'users' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END as status
UNION ALL
SELECT 
    'tokens' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tokens')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END as status
UNION ALL
SELECT 
    'BreakLogs' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'BreakLogs')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END as status;

\echo ''

-- ============================================================================
-- CHECK 6: Data Integrity Counts
-- ============================================================================
\echo '--- CHECK 6: Critical Data Counts ---'
SELECT 
    'consultation_requests' as table_name,
    COUNT(*) as row_count
FROM consultation_requests
UNION ALL
SELECT 
    'users' as table_name,
    COUNT(*) as row_count
FROM users
UNION ALL
SELECT 
    'tokens' as table_name,
    COUNT(*) as row_count
FROM tokens
UNION ALL
SELECT 
    'BreakLogs' as table_name,
    COUNT(*) as row_count
FROM "BreakLogs";

\echo ''

-- ============================================================================
-- CHECK 7: All Existing Tables
-- ============================================================================
\echo '--- CHECK 7: All Existing Tables (Expected: 18) ---'
SELECT 
    table_name,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND columns.table_name = tables.table_name) as column_count
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

\echo ''

-- ============================================================================
-- SUMMARY
-- ============================================================================
\echo '============================================================================'
\echo 'PRE-MIGRATION CHECK SUMMARY'
\echo '============================================================================'
\echo 'Expected state before migration:'
\echo '  - __EFMigrationsHistory: Empty (0 records)'
\echo '  - consultation_requests: 18 columns (missing 5 Phase 2 columns)'
\echo '  - active_discussion_assignments: Does not exist'
\echo '  - token_break_adjustments: Does not exist'
\echo '  - Total tables: 18'
\echo ''
\echo 'If actual state matches expected state, proceed with NEON_IMMEDIATE_FIX.sql'
\echo 'If actual state differs significantly, STOP and investigate'
\echo '============================================================================'
