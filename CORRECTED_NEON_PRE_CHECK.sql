-- ============================================================================
-- CORRECTED NEON PRODUCTION PRE-MIGRATION CHECK
-- ============================================================================
-- Purpose: Verify database state BEFORE applying CORRECTED_NEON_IMMEDIATE_FIX.sql
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in Neon SQL Editor or psql
-- Compatibility: Standard SQL (no psql-only commands)
-- ============================================================================

-- Migration History Status
SELECT 
    'Migration History Status' AS check_category,
    COUNT(*) as migration_count,
    CASE 
        WHEN COUNT(*) = 0 THEN 'WARNING: Empty migration history (expected)'
        ELSE 'OK: Migrations recorded'
    END as status
FROM "__EFMigrationsHistory";

-- Latest migrations if any
SELECT 
    'Latest 5 migrations' AS check_category,
    "MigrationId",
    "ProductVersion"
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId" DESC
LIMIT 5;

-- consultation_requests current columns
SELECT 
    'consultation_requests columns' AS check_category,
    column_name,
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
ORDER BY ordinal_position;

-- Missing Phase 2 columns check
SELECT 
    'Missing Phase 2 columns' AS check_category,
    missing_column,
    'MISSING - will be added' as status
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

-- consultation_requests row count
SELECT 
    'consultation_requests row count' AS check_category,
    COUNT(*) as total_requests
FROM consultation_requests;

-- Check for active_discussion_assignments (should NOT exist yet)
SELECT 
    'active_discussion_assignments status' AS check_category,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'active_discussion_assignments'
        ) THEN 'EXISTS (unexpected - should be created by migration)'
        ELSE 'DOES NOT EXIST (expected before migration)'
    END as table_status;

-- Check for token_break_adjustments (should NOT exist yet)
SELECT 
    'token_break_adjustments status' AS check_category,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN 'EXISTS (unexpected - should be created by migration)'
        ELSE 'DOES NOT EXIST (expected before migration)'
    END as table_status;

-- Verify dependent tables exist
SELECT 
    'Dependent tables check' AS check_category,
    'consultation_requests' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'consultation_requests')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END as status
UNION ALL
SELECT 
    'Dependent tables check',
    'users',
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END
UNION ALL
SELECT 
    'Dependent tables check',
    'tokens',
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tokens')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END
UNION ALL
SELECT 
    'Dependent tables check',
    'BreakLogs',
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'BreakLogs')
        THEN 'OK: EXISTS'
        ELSE 'ERROR: MISSING'
    END;

-- Data integrity counts
SELECT 
    'Critical data counts' AS check_category,
    'consultation_requests' as table_name,
    COUNT(*) as row_count
FROM consultation_requests
UNION ALL
SELECT 
    'Critical data counts',
    'users',
    COUNT(*)
FROM users
UNION ALL
SELECT 
    'Critical data counts',
    'tokens',
    COUNT(*)
FROM tokens
UNION ALL
SELECT 
    'Critical data counts',
    'BreakLogs',
    COUNT(*)
FROM "BreakLogs";

-- All existing tables count
SELECT 
    'All existing tables' AS check_category,
    COUNT(*) as total_tables,
    CASE 
        WHEN COUNT(*) = 18 THEN 'Expected 18 tables'
        ELSE 'WARNING: Expected 18, found ' || COUNT(*)
    END as verification
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE';

-- Table list
SELECT 
    'All existing tables (list)' AS check_category,
    table_name,
    (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND columns.table_name = tables.table_name) as column_count
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- FINAL VERDICT
SELECT 
    'FINAL VERDICT' AS verdict_category,
    '✅ Ready to proceed' AS status,
    'If all checks match expected state, run CORRECTED_NEON_IMMEDIATE_FIX.sql' AS next_step;

-- ============================================================================
-- Expected state summary:
-- - __EFMigrationsHistory: 0 records
-- - consultation_requests: Missing 5 Phase 2 columns
-- - active_discussion_assignments: Does not exist
-- - token_break_adjustments: Does not exist
-- - Total tables: 18
-- - All dependent tables present
-- ============================================================================
