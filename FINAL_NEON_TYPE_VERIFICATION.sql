-- ============================================================================
-- FINAL NEON TYPE VERIFICATION (Enhanced)
-- ============================================================================
-- Purpose: Verify actual PostgreSQL column types and primary key behavior
-- Safety: READ-ONLY queries, no schema modifications
-- Usage: Run in Neon SQL Editor BEFORE attempting any migration
-- ============================================================================
-- CRITICAL: This script MUST pass completely before migration
-- ============================================================================

-- ============================================================================
-- CHECK 1: Primary Key Types for Immediate Fix Migration
-- ============================================================================

SELECT 'PRIMARY KEY TYPE VERIFICATION' AS check_category;

-- consultation_requests.Id
SELECT 
    'consultation_requests.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.udt_name AS underlying_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN 'YES'
        ELSE 'NO'
    END AS is_primary_key,
    CASE 
        WHEN c.data_type = 'text' AND tc.constraint_type = 'PRIMARY KEY' 
            THEN '✅ CORRECT: TEXT PRIMARY KEY'
        WHEN c.data_type = 'text' AND tc.constraint_type IS NULL
            THEN '⚠️ WARNING: TEXT but not primary key'
        WHEN c.data_type != 'text' AND tc.constraint_type = 'PRIMARY KEY'
            THEN '❌ CRITICAL ERROR: Primary key but not TEXT (found: ' || c.data_type || ')'
        ELSE '❌ CRITICAL ERROR: Expected TEXT primary key'
    END AS verification_status
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'
AND c.table_name = 'consultation_requests'
AND c.column_name = 'Id';

-- tokens.Id
SELECT 
    'tokens.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.udt_name AS underlying_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN 'YES'
        ELSE 'NO'
    END AS is_primary_key,
    CASE 
        WHEN c.data_type = 'text' AND tc.constraint_type = 'PRIMARY KEY' 
            THEN '✅ CORRECT: TEXT PRIMARY KEY'
        WHEN c.data_type = 'text' AND tc.constraint_type IS NULL
            THEN '⚠️ WARNING: TEXT but not primary key'
        WHEN c.data_type != 'text' AND tc.constraint_type = 'PRIMARY KEY'
            THEN '❌ CRITICAL ERROR: Primary key but not TEXT (found: ' || c.data_type || ')'
        ELSE '❌ CRITICAL ERROR: Expected TEXT primary key'
    END AS verification_status
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'
AND c.table_name = 'tokens'
AND c.column_name = 'Id';

-- users.Id
SELECT 
    'users.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.udt_name AS underlying_type,
    c.numeric_precision,
    c.is_nullable,
    c.column_default,
    CASE 
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN 'YES'
        ELSE 'NO'
    END AS is_primary_key,
    CASE 
        WHEN c.column_default LIKE 'nextval%' THEN 'YES (SERIAL)'
        ELSE 'NO'
    END AS has_serial_behavior,
    CASE 
        WHEN c.data_type = 'integer' 
            AND tc.constraint_type = 'PRIMARY KEY' 
            AND c.column_default LIKE 'nextval%'
            THEN '✅ CORRECT: INTEGER SERIAL PRIMARY KEY'
        WHEN c.data_type = 'integer' AND tc.constraint_type = 'PRIMARY KEY' AND c.column_default IS NULL
            THEN '⚠️ WARNING: INTEGER PK but no auto-increment'
        WHEN c.data_type = 'integer' AND tc.constraint_type IS NULL
            THEN '❌ CRITICAL ERROR: INTEGER but not primary key'
        WHEN c.data_type != 'integer' AND tc.constraint_type = 'PRIMARY KEY'
            THEN '❌ CRITICAL ERROR: Primary key but not INTEGER (found: ' || c.data_type || ')'
        ELSE '❌ CRITICAL ERROR: Expected INTEGER serial primary key'
    END AS verification_status
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'
AND c.table_name = 'users'
AND c.column_name = 'Id';

-- BreakLogs.Id
SELECT 
    'BreakLogs.Id' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.udt_name AS underlying_type,
    c.numeric_precision,
    c.is_nullable,
    c.column_default,
    CASE 
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN 'YES'
        ELSE 'NO'
    END AS is_primary_key,
    CASE 
        WHEN c.column_default LIKE 'nextval%' THEN 'YES (SERIAL)'
        ELSE 'NO'
    END AS has_serial_behavior,
    CASE 
        WHEN c.data_type = 'integer' 
            AND tc.constraint_type = 'PRIMARY KEY' 
            AND c.column_default LIKE 'nextval%'
            THEN '✅ CORRECT: INTEGER SERIAL PRIMARY KEY'
        WHEN c.data_type = 'integer' AND tc.constraint_type = 'PRIMARY KEY' AND c.column_default IS NULL
            THEN '⚠️ WARNING: INTEGER PK but no auto-increment'
        WHEN c.data_type = 'integer' AND tc.constraint_type IS NULL
            THEN '❌ CRITICAL ERROR: INTEGER but not primary key'
        WHEN c.data_type != 'integer' AND tc.constraint_type = 'PRIMARY KEY'
            THEN '❌ CRITICAL ERROR: Primary key but not INTEGER (found: ' || c.data_type || ')'
        ELSE '❌ CRITICAL ERROR: Expected INTEGER serial primary key'
    END AS verification_status
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'
AND c.table_name = 'BreakLogs'
AND c.column_name = 'Id';

-- ============================================================================
-- CHECK 2: Sample Data Patterns
-- ============================================================================

SELECT '' AS separator;
SELECT 'SAMPLE DATA PATTERNS' AS check_category;

-- consultation_requests.Id samples
SELECT 
    'consultation_requests.Id samples' AS check_name,
    "Id",
    pg_typeof("Id") AS actual_pg_type,
    CASE 
        WHEN "Id" ~ '^[0-9]+$' THEN '⚠️ Numeric string (unexpected for string IDs)'
        WHEN "Id" ~ '^req-' THEN '✅ Prefix pattern (expected)'
        ELSE '✅ Non-numeric (expected for string IDs)'
    END AS pattern_analysis
FROM consultation_requests
ORDER BY "CreatedAt" DESC
LIMIT 3;

-- tokens.Id samples
SELECT 
    'tokens.Id samples' AS check_name,
    "Id",
    pg_typeof("Id") AS actual_pg_type,
    CASE 
        WHEN "Id" ~ '^[0-9]+$' THEN '⚠️ Numeric string (unexpected for string IDs)'
        WHEN "Id" ~ '^[A-Za-z]' THEN '✅ Alpha prefix (expected)'
        ELSE '✅ Non-numeric (expected for string IDs)'
    END AS pattern_analysis
FROM tokens
ORDER BY "CreatedAt" DESC
LIMIT 3;

-- ============================================================================
-- CHECK 3: Informational - machines.Id (NOT required for immediate fix)
-- ============================================================================

SELECT '' AS separator;
SELECT 'INFORMATIONAL CHECK (not required for immediate fix)' AS check_category;

-- machines.Id (informational only - for future deferred features)
SELECT 
    'machines.Id (INFORMATIONAL)' AS column_full_name,
    c.table_name,
    c.column_name,
    c.data_type,
    c.character_maximum_length,
    c.is_nullable,
    CASE 
        WHEN tc.constraint_type = 'PRIMARY KEY' THEN 'YES'
        ELSE 'NO'
    END AS is_primary_key,
    CASE 
        WHEN c.data_type = 'character varying' 
            AND c.character_maximum_length = 50
            AND tc.constraint_type = 'PRIMARY KEY'
            THEN '✅ CORRECT: VARCHAR(50) PRIMARY KEY (for deferred features)'
        WHEN c.data_type = 'character varying' 
            AND c.character_maximum_length != 50
            THEN '⚠️ WARNING: VARCHAR but not length 50 (found: ' || c.character_maximum_length || ')'
        WHEN c.data_type = 'text' 
            THEN '⚠️ WARNING: TEXT instead of VARCHAR(50)'
        ELSE '⚠️ Unexpected type: ' || c.data_type
    END AS verification_status,
    'This is informational only - NOT required for immediate fix migration' AS note
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'
AND c.table_name = 'machines'
AND c.column_name = 'Id';

-- ============================================================================
-- CHECK 4: Dependent Tables Existence
-- ============================================================================

SELECT '' AS separator;
SELECT 'DEPENDENT TABLES EXISTENCE' AS check_category;

SELECT 
    'consultation_requests' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'consultation_requests')
        THEN '✅ EXISTS (required)'
        ELSE '❌ MISSING (critical - immediate fix requires this)'
    END as status,
    'Required for active_discussion_assignments FK' AS purpose;

SELECT 
    'users' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')
        THEN '✅ EXISTS (required)'
        ELSE '❌ MISSING (critical - immediate fix requires this)'
    END as status,
    'Required for active_discussion_assignments FK' AS purpose;

SELECT 
    'tokens' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tokens')
        THEN '✅ EXISTS (required)'
        ELSE '❌ MISSING (critical - immediate fix requires this)'
    END as status,
    'Required for token_break_adjustments FK' AS purpose;

SELECT 
    'BreakLogs' as required_table,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'BreakLogs')
        THEN '✅ EXISTS (required)'
        ELSE '❌ MISSING (critical - immediate fix requires this)'
    END as status,
    'Required for token_break_adjustments FK' AS purpose;

-- ============================================================================
-- CHECK 5: Pre-Migration State
-- ============================================================================

SELECT '' AS separator;
SELECT 'PRE-MIGRATION STATE CHECK' AS check_category;

-- Check if new tables already exist (should NOT exist before migration)
SELECT 
    'active_discussion_assignments' AS table_name,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments')
        THEN '⚠️ ALREADY EXISTS (unexpected before first migration)'
        ELSE '✅ DOES NOT EXIST (expected state)'
    END as status;

SELECT 
    'token_break_adjustments' AS table_name,
    CASE 
        WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'token_break_adjustments')
        THEN '⚠️ ALREADY EXISTS (unexpected before first migration)'
        ELSE '✅ DOES NOT EXIST (expected state)'
    END as status;

-- Check Phase 2 columns in consultation_requests (should NOT exist before migration)
SELECT 
    'consultation_requests Phase 2 columns' AS check_name,
    COUNT(*) as existing_phase2_columns,
    CASE 
        WHEN COUNT(*) = 0 THEN '✅ NONE EXIST (expected state)'
        WHEN COUNT(*) = 5 THEN '⚠️ ALL 5 EXIST (migration already applied?)'
        ELSE '⚠️ PARTIAL STATE: ' || COUNT(*) || ' of 5 exist (requires investigation)'
    END as status
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt');

-- ============================================================================
-- FINAL VERDICT FOR IMMEDIATE FIX MIGRATION
-- ============================================================================

SELECT '' AS separator;
SELECT 'FINAL VERDICT' AS verdict_category;

-- Critical checks for immediate fix
SELECT 
    'PRIMARY KEY TYPE VERIFICATION' AS check_name,
    CASE 
        WHEN (
            -- consultation_requests.Id is TEXT PK
            (SELECT c.data_type FROM information_schema.columns c
             JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
             JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
             WHERE c.table_schema = 'public' AND c.table_name = 'consultation_requests' AND c.column_name = 'Id') = 'text'
            AND
            -- tokens.Id is TEXT PK
            (SELECT c.data_type FROM information_schema.columns c
             JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
             JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
             WHERE c.table_schema = 'public' AND c.table_name = 'tokens' AND c.column_name = 'Id') = 'text'
            AND
            -- users.Id is INTEGER PK
            (SELECT c.data_type FROM information_schema.columns c
             JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
             JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
             WHERE c.table_schema = 'public' AND c.table_name = 'users' AND c.column_name = 'Id') = 'integer'
            AND
            -- BreakLogs.Id is INTEGER PK
            (SELECT c.data_type FROM information_schema.columns c
             JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
             JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
             WHERE c.table_schema = 'public' AND c.table_name = 'BreakLogs' AND c.column_name = 'Id') = 'integer'
        )
        THEN '✅ PASS: All primary key types correct'
        ELSE '❌ FAIL: One or more primary key types incorrect'
    END AS verdict,
    'Review individual checks above for details' AS action;

-- Overall readiness
SELECT 
    'MIGRATION READINESS' AS check_name,
    CASE 
        WHEN (
            -- All 4 required tables exist
            EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'consultation_requests')
            AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'users')
            AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'tokens')
            AND EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'BreakLogs')
            AND
            -- All 4 primary key types correct
            (SELECT c.data_type FROM information_schema.columns c
             JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
             JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
             WHERE c.table_schema = 'public' AND c.table_name = 'consultation_requests' AND c.column_name = 'Id') = 'text'
            AND (SELECT c.data_type FROM information_schema.columns c
                 JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
                 JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
                 WHERE c.table_schema = 'public' AND c.table_name = 'tokens' AND c.column_name = 'Id') = 'text'
            AND (SELECT c.data_type FROM information_schema.columns c
                 JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
                 JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
                 WHERE c.table_schema = 'public' AND c.table_name = 'users' AND c.column_name = 'Id') = 'integer'
            AND (SELECT c.data_type FROM information_schema.columns c
                 JOIN information_schema.key_column_usage kcu ON c.table_name = kcu.table_name AND c.column_name = kcu.column_name
                 JOIN information_schema.table_constraints tc ON kcu.constraint_name = tc.constraint_name AND tc.constraint_type = 'PRIMARY KEY'
                 WHERE c.table_schema = 'public' AND c.table_name = 'BreakLogs' AND c.column_name = 'Id') = 'integer'
        )
        THEN '✅✅✅ SAFE TO PROCEED WITH IMMEDIATE FIX MIGRATION ✅✅✅'
        ELSE '❌❌❌ DO NOT PROCEED - REVIEW FAILURES ABOVE ❌❌❌'
    END AS final_verdict;

-- ============================================================================
-- END OF TYPE VERIFICATION
-- ============================================================================
-- If final verdict is ✅ SAFE TO PROCEED:
--   - Proceed with FINAL_NEON_IMMEDIATE_FIX.sql
-- If final verdict is ❌ DO NOT PROCEED:
--   - Review failures above
--   - Contact development team
--   - DO NOT attempt migration
-- ============================================================================
