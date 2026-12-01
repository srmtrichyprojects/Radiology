-- VERIFICATION SCRIPT: Compare existing PostgreSQL schema with InitialSchema migration
-- READ-ONLY - Does not modify any data

-- 1. Check if __EFMigrationsHistory exists
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = '__EFMigrationsHistory'
        ) THEN 'EXISTS'
        ELSE 'DOES NOT EXIST'
    END AS migrations_history_status;

-- 2. List all existing tables
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 3. Count tables (excluding __EFMigrationsHistory)
SELECT COUNT(*) as total_tables
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
AND table_name != '__EFMigrationsHistory';

-- 4. List all columns for verification against InitialSchema
SELECT 
    table_name,
    column_name,
    data_type,
    is_nullable,
    column_default
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name != '__EFMigrationsHistory'
ORDER BY table_name, ordinal_position;

-- 5. List all foreign keys
SELECT
    tc.table_name,
    kcu.column_name,
    ccu.table_name AS foreign_table_name,
    ccu.column_name AS foreign_column_name,
    rc.delete_rule
FROM information_schema.table_constraints AS tc
JOIN information_schema.key_column_usage AS kcu
    ON tc.constraint_name = kcu.constraint_name
    AND tc.table_schema = kcu.table_schema
JOIN information_schema.constraint_column_usage AS ccu
    ON ccu.constraint_name = tc.constraint_name
    AND ccu.table_schema = tc.table_schema
JOIN information_schema.referential_constraints AS rc
    ON rc.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_schema = 'public'
ORDER BY tc.table_name, kcu.column_name;

-- 6. List all indexes
SELECT
    schemaname,
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND tablename != '__EFMigrationsHistory'
ORDER BY tablename, indexname;

-- 7. Verify token_break_adjustments does NOT exist yet
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN 'ERROR: token_break_adjustments already exists!'
        ELSE 'OK: token_break_adjustments does not exist'
    END AS token_break_adjustments_check;
