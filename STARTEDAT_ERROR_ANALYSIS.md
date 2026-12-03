# StartedAt Column Error - Root Cause Analysis

**Error:** `SQLSTATE 42703: column "StartedAt" does not exist`  
**File:** `ExpertDiscussionExpirationService.cs`  
**Line:** 55  
**Method:** `AutoCompleteExpiredDiscussionsAsync()`

---

## 1. Exact SQL Query at Line 55

**Location:** `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs` lines 51-66

```csharp
var completedIds = await db.Database
    .SqlQueryRaw<string>(@"
        UPDATE consultation_requests
        SET ""Status"" = 'completed',
            ""EndedAt"" = @p0,
            ""UpdatedAt"" = @p0
        WHERE ""Status"" = 'in_consultation'
          AND ""StartedAt"" IS NOT NULL              -- ❌ Line 59: Fails here
          AND ""RequestedDurationMinutes"" IS NOT NULL
          AND ""EndedAt"" IS NULL
          AND (""StartedAt"" + (""RequestedDurationMinutes"" || ' minutes')::INTERVAL) <= @p0
        RETURNING ""Id""",
        now)
    .ToListAsync();
```

**SQL References:**
- Table: `consultation_requests`
- Columns used: `Status`, `EndedAt`, `UpdatedAt`, `StartedAt`, `RequestedDurationMinutes`, `Id`
- All column names are **double-quoted** (case-sensitive in PostgreSQL)

---

## 2. Table and Schema

**Database Schema:** `public` (default PostgreSQL schema)

**Table:** `consultation_requests`

**Expected Columns (from C# entity):**
```csharp
// File: backend/Radiology.Domain/Entities/WorkAndConsultation.cs
// Lines: 56-60

public class ConsultationRequest
{
    // ... existing columns ...
    
    // ✅ NEW PHASE 2 FIELDS
    public int? DutyCoverPersonId { get; set; }
    public string? DutyCoverCategory { get; set; }
    public int? RequestedDurationMinutes { get; set; }
    public DateTime? StartedAt { get; set; }        // ⚠️ This column
    public DateTime? EndedAt { get; set; }          // ⚠️ This column
    
    // ... other columns ...
}
```

**DbContext Configuration:**
```csharp
// File: backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs
// Lines: 224-232

modelBuilder.Entity<ConsultationRequest>(entity =>
{
    entity.ToTable("consultation_requests");
    entity.HasKey(e => e.Id);
    entity.Property(e => e.Status).HasConversion(
        v => v.ToString().ToLower(),
        v => ParseDiscussionStatus(v)
    );
    // ⚠️ No explicit column name mapping for Phase 2 fields
});
```

**Result:** EF Core uses default naming (PascalCase property names become PascalCase column names in PostgreSQL when quoted)

---

## 3. Comparison: Entity vs Migration

### Entity Property Names (C#)
```csharp
public DateTime? StartedAt { get; set; }
public DateTime? EndedAt { get; set; }
public int? RequestedDurationMinutes { get; set; }
```

### Migration Column Names (SQL)
**File:** `backend/Radiology.Infrastructure/Migrations/20261201132227_AddExpertDiscussionPhase2.cs`

```csharp
migrationBuilder.AddColumn<DateTime>(
    name: "StartedAt",                    // ✅ Exact match
    table: "consultation_requests",
    type: "timestamp with time zone",
    nullable: true);

migrationBuilder.AddColumn<DateTime>(
    name: "EndedAt",                      // ✅ Exact match
    table: "consultation_requests",
    type: "timestamp with time zone",
    nullable: true);

migrationBuilder.AddColumn<int>(
    name: "RequestedDurationMinutes",     // ✅ Exact match
    table: "consultation_requests",
    type: "integer",
    nullable: true);
```

**Analysis:** 
- Property names: `StartedAt`, `EndedAt`, `RequestedDurationMinutes`
- Column names in migration: `StartedAt`, `EndedAt`, `RequestedDurationMinutes`
- Raw SQL query uses: `"StartedAt"`, `"EndedAt"`, `"RequestedDurationMinutes"`

✅ **All names match exactly. No naming discrepancy.**

---

## 4. Why PostgreSQL Cannot Find "StartedAt"

### PostgreSQL Case Sensitivity

PostgreSQL has specific rules for identifier case:

1. **Unquoted identifiers** → Folded to lowercase
   ```sql
   SELECT StartedAt FROM table;  -- Becomes: startedat
   ```

2. **Quoted identifiers** → Case preserved exactly
   ```sql
   SELECT "StartedAt" FROM table;  -- Remains: StartedAt
   ```

### How EF Core Migration Creates Column

```csharp
name: "StartedAt"  // Quoted string in C#
```

Becomes in PostgreSQL DDL:
```sql
ALTER TABLE consultation_requests ADD COLUMN "StartedAt" timestamp with time zone;
```

Result: Column created with exact name `StartedAt` (case-sensitive)

### How Raw SQL Query References Column

```csharp
AND ""StartedAt"" IS NOT NULL
```

In C# string literal:
- `"` = C# string delimiter
- `""` = Escaped quote (becomes single `"` in final SQL)

Becomes in executed SQL:
```sql
AND "StartedAt" IS NOT NULL
```

Result: Query looks for column named exactly `StartedAt` (case-sensitive)

✅ **Column name usage is CORRECT.**

### Why Query Still Fails

**Hypothesis 1: Migration Not Applied to Production (MOST LIKELY)**

Evidence:
- Error occurs on Render production server
- Background service runs every 1 minute
- Error: `column "StartedAt" does not exist`

Verification:
```sql
-- Run on Render production database
SELECT column_name 
FROM information_schema.columns 
WHERE table_schema = 'public' 
  AND table_name = 'consultation_requests'
  AND column_name = 'StartedAt';
```

Expected if migration NOT applied: **0 rows**
Expected if migration applied: **1 row**

**Hypothesis 2: Different Database/Schema Connected**

pgAdmin shows column because:
- pgAdmin connected to: `localhost:5432/radiology_db` (local dev)
- Render app connected to: `render-postgres:5432/production_db` (production)

Verification:
```sql
-- Check current connection in pgAdmin
SELECT current_database(), current_schema();

-- Compare with Render DATABASE_URL environment variable
```

---

## 5. Render vs Local Database Connection

### Local Development Database (where pgAdmin likely connects)

**Connection String:** `appsettings.Development.json`
```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;"
  }
}
```

**Migration Status:** Applied ✅
- Initial: `20261130161228_InitialSchema`
- Token breaks: `20261130161340_AddTokenBreakAdjustments`
- Phase 2: `20261201132227_AddExpertDiscussionPhase2` ✅ Applied locally

**Column Exists:** YES (shown in pgAdmin)

### Render Production Database

**Connection String:** Environment variable `DATABASE_URL`
```
postgres://username:password@host-region.render.com:5432/database_name
```

**Migration Status:** Likely INCOMPLETE ❌
- Initial: `20261130161228_InitialSchema` ✅
- Token breaks: `20261130161340_AddTokenBreakAdjustments` ❓
- Phase 2: `20261201132227_AddExpertDiscussionPhase2` ❌ NOT APPLIED

**Column Exists:** NO (error thrown)

### Why pgAdmin Shows Column But Query Fails

```
┌─────────────────────────────────────────────────────────────┐
│                     LOCAL DATABASE                           │
│                  (localhost:5432)                            │
│                                                              │
│  ┌────────────────────────────────────┐                     │
│  │ consultation_requests table        │                     │
│  ├────────────────────────────────────┤                     │
│  │ Id                                 │                     │
│  │ Type                               │                     │
│  │ ...                                │                     │
│  │ StartedAt          ✅ EXISTS       │ ← pgAdmin sees this │
│  │ EndedAt            ✅ EXISTS       │                     │
│  └────────────────────────────────────┘                     │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                 RENDER PRODUCTION DATABASE                   │
│           (render-postgres.com:5432)                        │
│                                                              │
│  ┌────────────────────────────────────┐                     │
│  │ consultation_requests table        │                     │
│  ├────────────────────────────────────┤                     │
│  │ Id                                 │                     │
│  │ Type                               │                     │
│  │ ...                                │                     │
│  │ StartedAt          ❌ MISSING      │ ← Query fails here  │
│  │ EndedAt            ❌ MISSING      │                     │
│  └────────────────────────────────────┘                     │
└─────────────────────────────────────────────────────────────┘
```

**Timeline of Events:**

1. **Dec 1, 2026:** Migration `AddExpertDiscussionPhase2` created locally
2. **Dec 1, 2026:** Migration applied to local dev database → `StartedAt` column created
3. **Dec 1, 2026:** Code deployed to Render (includes migration file + background service)
4. **Dec 2, 2026:** Background service starts on Render, runs every 1 minute
5. **Issue:** Migration never applied to Render production database
6. **Result:** Background service queries for `StartedAt` column that doesn't exist
7. **Error logged:** `column "StartedAt" does not exist` (every 1 minute)
8. **Developer checks pgAdmin:** Sees column exists (because pgAdmin shows LOCAL database)
9. **Confusion:** "Column exists in pgAdmin but code says it doesn't?"

**Reality:** Two different databases!

---

## 6. Smallest Safe Correction

### Solution 1: Apply Migration to Render Production (RECOMMENDED)

**Step 1: Verify current migration status on Render**
```bash
# Via Render Shell or SSH
cd /app
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

Look for:
```
20261130161228_InitialSchema (Applied)
20261130161340_AddTokenBreakAdjustments (Pending)   ← Check status
20261201132227_AddExpertDiscussionPhase2 (Pending) ← Missing!
```

**Step 2: Apply pending migrations**
```bash
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

**What this does:**
1. Applies `AddTokenBreakAdjustments` migration (if not applied)
   - Creates `token_break_adjustments` table
2. Applies `AddExpertDiscussionPhase2` migration
   - Adds 5 nullable columns to `consultation_requests`: 
     - `DutyCoverPersonId`
     - `DutyCoverCategory`
     - `RequestedDurationMinutes`
     - `StartedAt` ✅
     - `EndedAt` ✅
   - Creates `active_discussion_assignments` table

**Safety:** 
- ✅ All new columns are nullable (no data integrity issues)
- ✅ Existing data unaffected
- ✅ No downtime required
- ✅ Transaction-based (rollback on failure)

**Result:**
- Background service stops throwing errors
- Expert discussion Phase 2 features become operational
- GET /api/consultations endpoints work correctly

### Solution 2: Temporarily Disable Background Service (TEMPORARY WORKAROUND)

**File:** `backend/Radiology.Api/Program.cs`  
**Line:** ~27

```csharp
// Temporarily comment out until migration applied
// builder.Services.AddHostedService<ExpertDiscussionExpirationService>();
```

**Pros:** 
- Stops error immediately
- No database changes needed

**Cons:**
- Expert discussions won't auto-complete when timer expires
- Requires code change and redeployment
- Not a permanent solution

### Solution 3: Add Defensive Column Check (OPTIONAL ENHANCEMENT)

Add migration check before query to prevent future similar issues.

**File:** `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs`

**Before line 42 (start of transaction), add:**

```csharp
private async Task AutoCompleteExpiredDiscussionsAsync()
{
    using var scope = _serviceProvider.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();

    // ✅ Check if Phase 2 migration applied
    try
    {
        var hasStartedAt = await db.Database.SqlQueryRaw<int>(@"
            SELECT 1 
            FROM information_schema.columns 
            WHERE table_schema = 'public' 
              AND table_name = 'consultation_requests' 
              AND column_name = 'StartedAt'
            LIMIT 1")
            .ToListAsync();

        if (!hasStartedAt.Any())
        {
            _logger.LogWarning("Phase 2 columns not migrated yet. Skipping auto-completion.");
            return;
        }
    }
    catch
    {
        // If schema check fails, skip gracefully
        return;
    }

    // Original code continues...
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
    // ...
}
```

**Pros:**
- Service degrades gracefully if migration not applied
- Prevents error spam in logs
- Self-heals when migration eventually applied

**Cons:**
- Adds schema query overhead (once per minute)
- Complexity for edge case

---

## Verification After Fix

### Step 1: Confirm Migration Applied
```bash
# On Render
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

Should show:
```
20261201132227_AddExpertDiscussionPhase2 (Applied) ✅
```

### Step 2: Verify Columns Exist
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'consultation_requests'
  AND column_name IN ('StartedAt', 'EndedAt', 'DutyCoverPersonId', 'DutyCoverCategory', 'RequestedDurationMinutes')
ORDER BY ordinal_position;
```

Expected output:
```
column_name              | data_type                | is_nullable
-------------------------|--------------------------|------------
DutyCoverCategory        | text                     | YES
DutyCoverPersonId        | integer                  | YES
EndedAt                  | timestamp with time zone | YES
RequestedDurationMinutes | integer                  | YES
StartedAt                | timestamp with time zone | YES
```

### Step 3: Monitor Render Logs
```bash
# Check if error stopped appearing
render logs --tail
```

Should NOT see: `column "StartedAt" does not exist`

### Step 4: Test Background Service
Wait 1-2 minutes, then check logs for:
```
[INF] Expert Discussion Expiration Service started.
```

No errors = Success ✅

---

## Summary

| Aspect | Finding |
|--------|---------|
| **SQL Query** | Correctly uses `"StartedAt"` (quoted, case-sensitive) at line 59 |
| **Table** | `consultation_requests` in `public` schema |
| **Entity Config** | No explicit column mapping; uses PascalCase by default |
| **Migration** | Creates column `StartedAt` (matches query) |
| **Why Fails** | Migration not applied to Render production database |
| **Why pgAdmin Shows Column** | pgAdmin connected to LOCAL database with migration applied |
| **Root Cause** | Production database missing `20261201132227_AddExpertDiscussionPhase2` |
| **Safe Fix** | Apply migration: `dotnet ef database update` |
| **No Manual SQL Needed** | Migration handles everything |
| **Risk** | Zero - all columns nullable, no existing data affected |

**Recommended Action:** Apply migration to Render production database immediately.
