-- ============================================================================
-- NEON PRODUCTION TYPE VERIFICATION
-- ============================================================================
-- Purpose: Verify actual PostgreSQL column types before migration
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in Neon SQL Editor or psql
-- ============================================================================
-- CRITICAL: Run this BEFORE applying any migration scripts
-- ============================================================================

-- ============================================================================
-- SECTION 1: Primary Key Type Verification
-- ============================================================================

SELECT 'PRIMARY KEY TYPES' AS check_category;

SELECT 
    'consultation_requests.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN c.data_type = 'text' THEN '✅ CORRECT (TEXT expected)'
        WHEN c.data_type = 'character varying' THEN '⚠️ VARCHAR instead of TEXT'
        WHEN c.data_type = 'integer' THEN '❌ CRITICAL ERROR - Should be TEXT'
        ELSE '⚠️ UNEXPECTED TYPE'
    END AS verification_status
FROM information_schema.columns c
WHERE c.table_schema = 'public'
AND c.table_name = 'consultation_requests'
AND c.column_name = 'Id'

UNION ALL

SELECT 
    'tokens.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN c.data_type = 'text' THEN '✅ CORRECT (TEXT expected)'
        WHEN c.data_type = 'character varying' THEN '⚠️ VARCHAR instead of TEXT'
        WHEN c.data_type = 'integer' THEN '❌ CRITICAL ERROR - Should be TEXT'
        ELSE '⚠️ UNEXPECTED TYPE'
    END AS verification_status
FROM information_schema.columns c
WHERE c.table_schema = 'public'
AND c.table_name = 'tokens'
AND c.column_name = 'Id'

UNION ALL

SELECT 
    'users.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN c.data_type = 'integer' THEN '✅ CORRECT (INTEGER expected)'
        ELSE '❌ CRITICAL ERROR - Should be INTEGER'
    END AS verification_status
FROM information_schema.columns c
WHERE c.table_schema = 'public'
AND c.table_name = 'users'
AND c.column_name = 'Id'

UNION ALL

SELECT 
    'machines.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN c.data_type = 'character varying' AND c.character_maximum_length = 50 
            THEN '✅ CORRECT (VARCHAR(50) expected)'
        WHEN c.data_type = 'character varying' 
            THEN '⚠️ VARCHAR but wrong length (expected 50)'
        WHEN c.data_type = 'text' 
            THEN '⚠️ TEXT instead of VARCHAR(50)'
        WHEN c.data_type = 'integer' 
            THEN '❌ CRITICAL ERROR - Should be VARCHAR(50)'
        ELSE '⚠️ UNEXPECTED TYPE'
    END AS verification_status
FROM information_schema.columns c
WHERE c.table_schema = 'public'
AND c.table_name = 'machines'
AND c.column_name = 'Id'

UNION ALL

SELECT 
    'BreakLogs.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN c.data_type = 'integer' THEN '✅ CORRECT (INTEGER expected)'
        ELSE '❌ CRITICAL ERROR - Should be INTEGER'
    END AS verification_status
FROM information_schema.columns c
WHERE c.table_schema = 'public'
AND c.table_name = 'BreakLogs'
AND c.column_name = 'Id';

-- ============================================================================
-- SECTION 2: Detailed Type Information
-- ============================================================================

SELECT '' AS separator;
SELECT 'DETAILED TYPE INFORMATION' AS check_category;

SELECT 
    table_name,
    column_name,
    data_type,
    udt_name AS underlying_type,
    character_maximum_length,
    numeric_precision,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
AND (
    (table_name = 'consultation_requests' AND column_name = 'Id')
    OR (table_name = 'tokens' AND column_name = 'Id')
    OR (table_name = 'users' AND column_name = 'Id')
    OR (table_name = 'machines' AND column_name = 'Id')
    OR (table_name = 'BreakLogs' AND column_name = 'Id')
)
ORDER BY table_name, column_name;

-- ============================================================================
-- SECTION 3: Foreign Key Compatibility Check
-- ============================================================================

SELECT '' AS separator;
SELECT 'FOREIGN KEY COMPATIBILITY' AS check_category;

-- Check if active_discussion_assignments already exists (shouldn't)
SELECT 
    'active_discussion_assignments table' AS object_name,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'active_discussion_assignments'
        ) THEN '⚠️ EXISTS (unexpected - should be created by migration)'
        ELSE '✅ DOES NOT EXIST (expected before migration)'
    END AS status;

-- Check if token_break_adjustments already exists (shouldn't)
SELECT 
    'token_break_adjustments table' AS object_name,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN '⚠️ EXISTS (unexpected - should be created by migration)'
        ELSE '✅ DOES NOT EXIST (expected before migration)'
    END AS status;

-- ============================================================================
-- SECTION 4: Sample Data Type Check
-- ============================================================================

SELECT '' AS separator;
SELECT 'SAMPLE DATA VERIFICATION' AS check_category;

-- Check actual values in consultation_requests.Id
SELECT 
    'consultation_requests.Id samples' AS check_name,
    "Id",
    pg_typeof("Id") AS actual_pg_type,
    CASE 
        WHEN "Id" ~ '^[0-9]+$' THEN '⚠️ Numeric string (could be INTEGER)'
        WHEN "Id" ~ '^req-' THEN '✅ Prefix pattern (definitely TEXT)'
        ELSE '✅ Non-numeric (definitely TEXT)'
    END AS pattern_analysis
FROM consultation_requests
LIMIT 5;

-- Check actual values in tokens.Id
SELECT 
    'tokens.Id samples' AS check_name,
    "Id",
    pg_typeof("Id") AS actual_pg_type,
    CASE 
        WHEN "Id" ~ '^[0-9]+$' THEN '⚠️ Numeric string (could be INTEGER)'
        WHEN "Id" ~ '^[A-Z]' THEN '✅ Alpha prefix (definitely TEXT)'
        ELSE '✅ Non-numeric (definitely TEXT)'
    END AS pattern_analysis
FROM tokens
LIMIT 5;

-- Check actual values in machines.Id
SELECT 
    'machines.Id samples' AS check_name,
    "Id",
    pg_typeof("Id") AS actual_pg_type,
    LENGTH("Id") AS id_length,
    CASE 
        WHEN LENGTH("Id") > 50 THEN '❌ EXCEEDS VARCHAR(50)'
        WHEN "Id" ~ '^mach-' THEN '✅ Prefix pattern'
        ELSE '✅ Within length'
    END AS length_check
FROM machines
LIMIT 5;

-- ============================================================================
-- SECTION 5: Critical Decision Matrix
-- ============================================================================

SELECT '' AS separator;
SELECT 'MIGRATION READINESS DECISION' AS check_category;

SELECT 
    'consultation_requests.Id' AS critical_check,
    (SELECT data_type FROM information_schema.columns 
     WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'Id') AS current_type,
    'TEXT' AS required_type,
    CASE 
        WHEN (SELECT data_type FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'Id') = 'text'
        THEN '✅ SAFE TO PROCEED'
        ELSE '❌ STOP - TYPE MISMATCH'
    END AS migration_safety

UNION ALL

SELECT 
    'tokens.Id' AS critical_check,
    (SELECT data_type FROM information_schema.columns 
     WHERE table_schema = 'public' AND table_name = 'tokens' AND column_name = 'Id') AS current_type,
    'TEXT' AS required_type,
    CASE 
        WHEN (SELECT data_type FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'tokens' AND column_name = 'Id') = 'text'
        THEN '✅ SAFE TO PROCEED'
        ELSE '❌ STOP - TYPE MISMATCH'
    END AS migration_safety

UNION ALL

SELECT 
    'users.Id' AS critical_check,
    (SELECT data_type FROM information_schema.columns 
     WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'Id') AS current_type,
    'INTEGER' AS required_type,
    CASE 
        WHEN (SELECT data_type FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'Id') = 'integer'
        THEN '✅ SAFE TO PROCEED'
        ELSE '❌ STOP - TYPE MISMATCH'
    END AS migration_safety

UNION ALL

SELECT 
    'machines.Id' AS critical_check,
    (SELECT data_type FROM information_schema.columns 
     WHERE table_schema = 'public' AND table_name = 'machines' AND column_name = 'Id') AS current_type,
    'VARCHAR(50)' AS required_type,
    CASE 
        WHEN (SELECT data_type FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'machines' AND column_name = 'Id') = 'character varying'
        AND (SELECT character_maximum_length FROM information_schema.columns 
             WHERE table_schema = 'public' AND table_name = 'machines' AND column_name = 'Id') = 50
        THEN '✅ SAFE TO PROCEED'
        ELSE '⚠️ WARNING - Length mismatch'
    END AS migration_safety

UNION ALL

SELECT 
    'BreakLogs.Id' AS critical_check,
    (SELECT data_type FROM information_schema.columns 
     WHERE table_schema = 'public' AND table_name = 'BreakLogs' AND column_name = 'Id') AS current_type,
    'INTEGER' AS required_type,
    CASE 
        WHEN (SELECT data_type FROM information_schema.columns 
              WHERE table_schema = 'public' AND table_name = 'BreakLogs' AND column_name = 'Id') = 'integer'
        THEN '✅ SAFE TO PROCEED'
        ELSE '❌ STOP - TYPE MISMATCH'
    END AS migration_safety;

-- ============================================================================
-- FINAL VERDICT
-- ============================================================================

SELECT '' AS separator;
SELECT 'FINAL VERDICT' AS verdict_category;

SELECT 
    COUNT(*) FILTER (
        WHERE (table_name = 'consultation_requests' AND column_name = 'Id' AND data_type = 'text')
           OR (table_name = 'tokens' AND column_name = 'Id' AND data_type = 'text')
           OR (table_name = 'users' AND column_name = 'Id' AND data_type = 'integer')
           OR (table_name = 'machines' AND column_name = 'Id' AND data_type = 'character varying' AND character_maximum_length = 50)
           OR (table_name = 'BreakLogs' AND column_name = 'Id' AND data_type = 'integer')
    ) AS correct_types_count,
    5 AS required_correct_count,
    CASE 
        WHEN COUNT(*) FILTER (
            WHERE (table_name = 'consultation_requests' AND column_name = 'Id' AND data_type = 'text')
               OR (table_name = 'tokens' AND column_name = 'Id' AND data_type = 'text')
               OR (table_name = 'users' AND column_name = 'Id' AND data_type = 'integer')
               OR (table_name = 'machines' AND column_name = 'Id' AND data_type = 'character varying' AND character_maximum_length = 50)
               OR (table_name = 'BreakLogs' AND column_name = 'Id' AND data_type = 'integer')
        ) = 5
        THEN '✅ ALL TYPES CORRECT - SAFE TO PROCEED WITH CORRECTED SCRIPTS'
        ELSE '❌ TYPE MISMATCHES FOUND - DO NOT PROCEED'
    END AS final_verdict
FROM information_schema.columns
WHERE table_schema = 'public'
AND (
    (table_name = 'consultation_requests' AND column_name = 'Id')
    OR (table_name = 'tokens' AND column_name = 'Id')
    OR (table_name = 'users' AND column_name = 'Id')
    OR (table_name = 'machines' AND column_name = 'Id')
    OR (table_name = 'BreakLogs' AND column_name = 'Id')
);

-- ============================================================================
-- EXECUTION COMPLETE
-- ============================================================================
-- Review results above:
-- - All ✅ CORRECT = Proceed with CORRECTED migration scripts
-- - Any ❌ CRITICAL ERROR = STOP, investigate schema before migration
-- - Any ⚠️ WARNING = Review with DBA, may need script adjustments
-- ============================================================================
