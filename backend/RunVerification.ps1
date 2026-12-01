# PowerShell script to execute verification queries
$env:PGPASSWORD = 'postgres'

Write-Host "=== DATABASE SCHEMA VERIFICATION ===" -ForegroundColor Cyan
Write-Host ""

# Test connection
Write-Host "Testing connection..." -ForegroundColor Yellow
$testQuery = "SELECT version();"
$result = psql -h localhost -p 5432 -U postgres -d radiology_db -t -c $testQuery 2>&1

if ($LASTEXITCODE -ne 0) {
    Write-Host "ERROR: Cannot connect to database" -ForegroundColor Red
    Write-Host $result
    exit 1
}

Write-Host "✅ Connected to radiology_db" -ForegroundColor Green
Write-Host ""

# 1. Check __EFMigrationsHistory
Write-Host "1. Checking __EFMigrationsHistory..." -ForegroundColor Yellow
$query1 = @"
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = '__EFMigrationsHistory'
        ) THEN 'EXISTS'
        ELSE 'DOES NOT EXIST'
    END AS status;
"@
psql -h localhost -p 5432 -U postgres -d radiology_db -c $query1

# If exists, show migrations
$checkExists = psql -h localhost -p 5432 -U postgres -d radiology_db -t -c "SELECT EXISTS (SELECT FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '__EFMigrationsHistory');" 2>&1
if ($checkExists -match "t") {
    Write-Host "   Existing migrations:" -ForegroundColor Yellow
    psql -h localhost -p 5432 -U postgres -d radiology_db -c 'SELECT "MigrationId", "ProductVersion" FROM "__EFMigrationsHistory" ORDER BY "MigrationId";'
}
Write-Host ""

# 2. Count and list tables
Write-Host "2. Counting tables..." -ForegroundColor Yellow
$query2 = @"
SELECT COUNT(*) as total_tables
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
AND table_name != '__EFMigrationsHistory';
"@
psql -h localhost -p 5432 -U postgres -d radiology_db -c $query2
Write-Host ""

Write-Host "3. Listing all tables..." -ForegroundColor Yellow
$query3 = @"
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_type = 'BASE TABLE'
AND table_name != '__EFMigrationsHistory'
ORDER BY table_name;
"@
psql -h localhost -p 5432 -U postgres -d radiology_db -c $query3
Write-Host ""

# 3. Check token_break_adjustments
Write-Host "4. Checking token_break_adjustments..." -ForegroundColor Yellow
$query4 = @"
SELECT 
    CASE 
        WHEN EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'token_break_adjustments'
        ) THEN 'ERROR: Already exists!'
        ELSE 'OK: Does not exist'
    END AS status;
"@
psql -h localhost -p 5432 -U postgres -d radiology_db -c $query4
Write-Host ""

Write-Host "=== VERIFICATION COMPLETE ===" -ForegroundColor Cyan
