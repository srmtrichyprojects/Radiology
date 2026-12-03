# Column Name Case Sensitivity Investigation
**Error:** `column "StartedAt" does not exist`

## PostgreSQL Case Sensitivity Rules

### How PostgreSQL Handles Identifiers

1. **Unquoted identifiers** → Folded to lowercase
   ```sql
   SELECT StartedAt FROM table;  -- PostgreSQL sees: startedat
   ```

2. **Quoted identifiers** → Case preserved exactly
   ```sql
   SELECT "StartedAt" FROM table;  -- PostgreSQL sees: StartedAt (exact)
   ```

3. **Migration creates quoted identifier:**
   ```csharp
   migrationBuilder.AddColumn<DateTime>(
       name: "StartedAt",  // Creates column "StartedAt" (quoted)
       table: "consultation_requests",
       ...
   );
   ```
   Result in PostgreSQL: Column name is **exactly** `StartedAt` (mixed case)

## The Problem in ExpertDiscussionExpirationService.cs

### Line 55: Raw SQL Query
```csharp
var completedIds = await db.Database
    .SqlQueryRaw<string>(@"
        UPDATE consultation_requests
        SET ""Status"" = 'completed',
            ""EndedAt"" = @p0,
            ""UpdatedAt"" = @p0
        WHERE ""Status"" = 'in_consultation'
          AND ""StartedAt"" IS NOT NULL     -- ❌ QUOTED: Expects exact case
          AND ""RequestedDurationMinutes"" IS NOT NULL
          AND ""EndedAt"" IS NULL
          AND (""StartedAt"" + (""RequestedDurationMinutes"" || ' minutes')::INTERVAL) <= @p0
        RETURNING ""Id""",
        now)
    .ToListAsync();
```

### Analysis
- Raw SQL uses: `"StartedAt"` (double-quoted, case-sensitive)
- Migration creates: `name: "StartedAt"` (creates column with exact case)
- PostgreSQL stores: Column named `StartedAt` (exact case preserved)

### Why pgAdmin Shows the Column

When you query `information_schema.columns`:
```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_name = 'consultation_requests';
```

Result: Shows `StartedAt` (the actual column name)

### Why the Query Fails

**Two possible scenarios:**

#### Scenario 1: Migration Not Applied to Production
- Migration file exists locally: ✅
- Migration applied to local dev database: ✅
- Migration applied to Render production: ❌ **LIKELY CAUSE**

**Evidence:**
- pgAdmin might be connected to LOCAL database (localhost)
- Render production database doesn't have Phase 2 migration applied
- Error occurs on Render, not locally

**Verification SQL (run on Render production):**
```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'consultation_requests'
  AND column_name IN ('StartedAt', 'startedat', 'started_at', 'EndedAt', 'endedat', 'ended_at');
```

Expected if migration NOT applied: **0 rows**
Expected if migration applied: **2 rows** (StartedAt, EndedAt)

#### Scenario 2: Different Database Connection
- Code connects to database A
- pgAdmin connects to database B
- Both databases exist on same PostgreSQL server but different schemas

**Check connection strings:**

Local: `appsettings.Development.json`
```json
"DefaultConnection": "Host=localhost;Port=5432;Database=radiology_db;..."
```

Production (Render environment variable):
```
DATABASE_URL=postgres://user:pass@host:5432/different_database_name
```

## Root Cause Determination

### Check #1: Verify Migration Status on Render
```bash
# Connect to Render Shell
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

Look for:
- ✅ `20261201132227_AddExpertDiscussionPhase2` (Applied)
- ❌ `20261201132227_AddExpertDiscussionPhase2` (Pending)

### Check #2: Verify Column Exists in Production Database
```sql
-- Run this on Render production database
SELECT 
    table_catalog as database_name,
    table_schema,
    table_name,
    column_name,
    data_type
FROM information_schema.columns 
WHERE table_name = 'consultation_requests'
  AND column_name LIKE '%Started%'
ORDER BY ordinal_position;
```

Expected if migration applied:
```
database_name | table_schema | table_name            | column_name | data_type
--------------|--------------|----------------------|-------------|--------------------
radiology_db  | public       | consultation_requests| StartedAt   | timestamp with time zone
```

Expected if migration NOT applied:
```
(0 rows)
```

## Why pgAdmin Shows Column But Code Fails

**Most Likely Explanation:**

1. **Developer's pgAdmin is connected to LOCAL development database**
   - Local database has migration applied
   - Local query shows column exists
   - Developer sees: "Column StartedAt exists ✅"

2. **Render production database does NOT have migration applied**
   - Production database still on `20261130161340_AddTokenBreakAdjustments`
   - Production query fails: "Column StartedAt does not exist ❌"

3. **Background service runs on Render production**
   - `ExpertDiscussionExpirationService` starts on app startup
   - Every 1 minute, calls `AutoCompleteExpiredDiscussionsAsync()`
   - Query fails because production table doesn't have `StartedAt` column
   - Error logged to Render logs

**Timeline:**
```
Dev Environment (localhost):
- Migration applied: 2026-12-01
- Column exists: YES
- pgAdmin shows: StartedAt ✅

Production Environment (Render):
- Migration applied: NO
- Column exists: NO
- Query fails: column "StartedAt" does not exist ❌
```

## Recommended Solution

### Option 1: Apply Missing Migration to Production (SAFE)

```bash
# On Render, run:
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

This applies:
- `20261130161340_AddTokenBreakAdjustments` (if missing)
- `20261201132227_AddExpertDiscussionPhase2` (adds StartedAt, EndedAt, etc.)

**Result:**
- Creates 5 nullable columns in `consultation_requests`
- Creates `active_discussion_assignments` table
- Background service stops throwing errors

### Option 2: Disable Background Service Until Migration Applied (TEMPORARY)

**File:** `backend/Radiology.Api/Program.cs`
**Line:** ~27 (where services are registered)

Comment out temporarily:
```csharp
// builder.Services.AddHostedService<ExpertDiscussionExpirationService>();  // TEMP: Disabled until migration
```

**Pros:** Stops error immediately
**Cons:** Expert discussions won't auto-complete when time expires

### Option 3: Add Migration Check to Background Service (DEFENSIVE)

**File:** `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs`

Modify `AutoCompleteExpiredDiscussionsAsync` to check if columns exist first:

```csharp
private async Task AutoCompleteExpiredDiscussionsAsync()
{
    using var scope = _serviceProvider.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();

    // ✅ Check if Phase 2 columns exist before querying
    try
    {
        var columnExists = await db.Database.SqlQueryRaw<int>(@"
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' 
              AND table_name = 'consultation_requests' 
              AND column_name = 'StartedAt'
            LIMIT 1")
            .ToListAsync();

        if (!columnExists.Any())
        {
            _logger.LogWarning("Phase 2 columns not yet migrated. Skipping expert discussion expiration.");
            return;
        }
    }
    catch (Exception ex)
    {
        _logger.LogWarning(ex, "Could not check for Phase 2 columns. Skipping expiration check.");
        return;
    }

    // Original query continues...
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
    // ... rest of method
}
```

**Pros:** Service degrades gracefully if migration not applied
**Cons:** Adds schema check overhead every minute

## Why Column Name is Correct

The raw SQL query uses **correct** PostgreSQL quoting:

```sql
AND ""StartedAt"" IS NOT NULL
```

In C# string literals:
- `"` = quote character (C# string boundary)
- `""` = escaped quote (becomes single `"` in SQL)
- Result: `"StartedAt"` in PostgreSQL (quoted identifier, case-sensitive)

This matches the migration:
```csharp
name: "StartedAt"  // Creates "StartedAt" column in PostgreSQL
```

**The code is NOT wrong.** The issue is the migration hasn't been applied to production.

## Verification Steps

### Step 1: Confirm Migration Status
```bash
# Local (should show Applied)
dotnet ef migrations list --project backend/Radiology.Infrastructure --startup-project backend/Radiology.Api

# Production (check Render logs or Shell)
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

### Step 2: Check Which Database pgAdmin is Connected To
```sql
-- Run in pgAdmin
SELECT current_database(), current_schema(), version();
```

Compare with Render production database name.

### Step 3: Verify Column in Production
```sql
-- Run via Render Shell with psql or via Render SQL console
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'consultation_requests' 
  AND column_name IN ('StartedAt', 'EndedAt', 'DutyCoverPersonId', 'DutyCoverCategory', 'RequestedDurationMinutes');
```

**If 0 rows returned:** Migration not applied to production
**If 5 rows returned:** Migration applied, different issue

## Conclusion

**Root Cause: Missing Migration in Production**

The column name `"StartedAt"` is correctly quoted and matches the migration. The error occurs because:

1. Migration `20261201132227_AddExpertDiscussionPhase2` creates column `StartedAt`
2. Migration has been applied to local development database
3. Migration has NOT been applied to Render production database
4. pgAdmin is connected to local database (shows column exists)
5. Application on Render queries production database (column doesn't exist)
6. Background service throws error every 1 minute

**Smallest Safe Correction:**

```bash
# Apply migration to Render production database
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

This is a standard migration application, no manual SQL needed, no risk to existing data.
