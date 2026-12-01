# EF Core Migration Fix Summary

## Problem
The initial migration `20261130153405_AddTokenBreakAdjustments.cs` was generating the **ENTIRE database schema** instead of only the `token_break_adjustments` table.

## Root Cause
- **Program.cs line 162** was using `EnsureCreatedAsync()` instead of migrations
- This created the database schema WITHOUT the `__EFMigrationsHistory` table
- EF Core had no migration history, so it treated the first migration as "initial" and generated the full schema

## Solution Applied

### Step 1: Remove Bad Migration
```bash
dotnet ef migrations remove --force
```
Removed the incorrectly generated migration.

### Step 2: Fix Program.cs
Changed from:
```csharp
await db.Database.EnsureCreatedAsync();
```
To:
```csharp
await db.Database.MigrateAsync();
```

### Step 3: Create Baseline Migration
1. Temporarily commented out `TokenBreakAdjustment` DbSet and configuration
2. Temporarily commented out usage in `ResourceService.cs`
3. Created baseline migration representing current schema:
```bash
dotnet ef migrations add InitialSchema
```

This created:
- `20261130154855_InitialSchema.cs` - Full existing schema
- `20261130154855_InitialSchema.Designer.cs`
- Updated `RadiologyDbContextModelSnapshot.cs`

### Step 4: Mark Baseline as Applied
Created SQL script: `MarkMigrationApplied.sql`
```sql
CREATE TABLE IF NOT EXISTS "__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL,
    CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId")
);

INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261130154855_InitialSchema', '9.0.0')
ON CONFLICT ("MigrationId") DO NOTHING;
```

**ACTION REQUIRED:** Run this SQL script against the database before applying new migrations.

### Step 5: Restore TokenBreakAdjustment
1. Uncommented `TokenBreakAdjustment` DbSet and configuration
2. Restored usage in `ResourceService.cs`

### Step 6: Create Token Break Adjustments Migration
```bash
dotnet ef migrations add AddTokenBreakAdjustments
```

This created:
- `20261130154956_AddTokenBreakAdjustments.cs` - **ONLY token_break_adjustments table**
- `20261130154956_AddTokenBreakAdjustments.Designer.cs`

## Verification

### Migration Content (CORRECT)
The new migration creates ONLY:
```sql
CREATE TABLE token_break_adjustments (
    Id integer PRIMARY KEY,
    TokenId text NOT NULL,
    BreakLogId integer NOT NULL,
    AdjustmentMinutes integer NOT NULL,
    AppliedAt timestamp with time zone NOT NULL,
    
    -- Foreign keys
    CONSTRAINT FK_token_break_adjustments_tokens_TokenId 
        FOREIGN KEY (TokenId) REFERENCES tokens(Id) ON DELETE RESTRICT,
    CONSTRAINT FK_token_break_adjustments_BreakLogs_BreakLogId 
        FOREIGN KEY (BreakLogId) REFERENCES BreakLogs(Id) ON DELETE CASCADE
);

-- Indexes
CREATE INDEX IX_token_break_adjustments_BreakLogId 
    ON token_break_adjustments (BreakLogId);
    
CREATE UNIQUE INDEX IX_token_break_adjustments_token_break 
    ON token_break_adjustments (TokenId, BreakLogId);
```

### Down Migration (SAFE)
```sql
DROP TABLE token_break_adjustments;
```
Removes **ONLY** the new table, preserving all existing tables.

## Migration Files

### Current State
```
backend/Radiology.Infrastructure/Migrations/
├── 20261130154855_InitialSchema.cs                    (Baseline - needs to be marked as applied)
├── 20261130154855_InitialSchema.Designer.cs
├── 20261130154956_AddTokenBreakAdjustments.cs        (Ready to apply)
├── 20261130154956_AddTokenBreakAdjustments.Designer.cs
└── RadiologyDbContextModelSnapshot.cs
```

### Deleted
```
20261130153405_AddTokenBreakAdjustments.cs (BAD - contained full schema)
```

## Next Steps (AWAITING APPROVAL)

### 1. Mark Baseline Migration as Applied
Run the SQL script to create `__EFMigrationsHistory` and mark `InitialSchema` as applied:
```bash
# Using psql
psql -h localhost -p 5432 -U postgres -d radiology_db -f backend/Radiology.Infrastructure/Scripts/MarkMigrationApplied.sql

# OR using dotnet-ef with connection string
dotnet ef database update InitialSchema --connection "Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;" --project Radiology.Infrastructure --startup-project Radiology.Api
```

### 2. Verify Migration Status
```bash
cd backend
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

Expected output:
```
20261130154855_InitialSchema (Applied)
20261130154956_AddTokenBreakAdjustments (Pending)
```

### 3. Apply Token Break Adjustments Migration
```bash
cd backend
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

### 4. Verify Table Creation
Run SQL query:
```sql
SELECT table_name, column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'token_break_adjustments'
ORDER BY ordinal_position;
```

## Safety Guarantees

✅ **No existing tables will be modified**
✅ **No existing data will be deleted**
✅ **Down migration removes ONLY token_break_adjustments**
✅ **Foreign key constraints preserve data integrity**
✅ **Unique constraint prevents duplicate adjustments**
✅ **Idempotent SQL scripts (ON CONFLICT DO NOTHING)**

## Files Modified

1. `backend/Radiology.Api/Program.cs` - Changed `EnsureCreatedAsync()` → `MigrateAsync()`
2. `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` - Added TokenBreakAdjustment configuration
3. `backend/Radiology.Infrastructure/Services/ResourceService.cs` - Restored GetTokenBreakAdjustmentsAsync
4. Created baseline and new migrations

## Connection String
```
Host=localhost;Port=5432;Database=radiology_db;Username=postgres;Password=postgres;
```

## AWAITING USER APPROVAL
**DO NOT apply migrations without explicit user approval.**
