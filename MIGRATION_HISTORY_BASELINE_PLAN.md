# Migration History Baseline Plan

## Problem Statement

The Neon production database (`neondb`) has an **empty `__EFMigrationsHistory` table** despite containing 18 existing application tables with production data. After applying `NEON_IMMEDIATE_FIX.sql`, the database will have 20 tables but still 0 migration records.

This creates two critical issues:

1. **Future EF Core migrations may fail or behave unpredictably** because EF believes the database is empty
2. **Migration ordering and dependencies cannot be tracked** without proper baseline

## Root Cause Analysis

The empty migration history indicates one of these scenarios occurred:

1. **Initial schema created outside EF migrations** (manual SQL scripts or database-first approach)
2. **`__EFMigrationsHistory` was truncated/deleted** after migrations were applied
3. **Database was cloned/restored from backup** before migration history was established
4. **Migrations were applied with `--no-history` flag** (unlikely but possible)

## Current State (After NEON_IMMEDIATE_FIX.sql)

### Tables in Production (20 total)
1. `__EFMigrationsHistory` ✓ (exists but empty)
2. `active_discussion_assignments` ✓ (from immediate fix)
3. `BreakLogs` ✓
4. `consultation_requests` ✓ (with Phase 2 columns)
5. `ConsultationTypes` ✓
6. `Dashboards` ✓
7. `Departments` ✓
8. `ExpertDiscussions` ✓
9. `machines` ✓
10. `Modalities` ✓
11. `Notifications` ✓
12. `patient_records` ✓
13. `radiologists` ✓
14. `Reports` ✓
15. `ScheduleTypes` ✓
16. `Specialities` ✓
17. `token_break_adjustments` ✓ (from immediate fix)
18. `tokens` ✓
19. `UserRole` ✓
20. `users` ✓

### Tables NOT in Production (Deferred)
- `PasswordResetTokens` (DbContext only, no migration)
- `machine_staff_assignments` (from 20261202140654_AddMachineStaffAssignments)

### Migration Files in Codebase (13 total)
```
20241112051940_AddSpecialities.cs
20241112154324_CreateTables.cs
20241112154542_AddCascadeDelete.cs
20241112155231_RemoveWrongRelations.cs
20241112160056_AddFirstAndLastNameToRadiologists.cs
20241112160345_AddNameField.cs
20241116140044_AddBreakLogIdToTokens.cs
20241117150039_AddConsultationTypes.cs
20241118143701_UpdateConsultationRequest.cs
20241118170057_AddConsultationStatus.cs
20261130161340_AddTokenBreakAdjustments.cs      ← Applied in NEON_IMMEDIATE_FIX
20261201132227_AddExpertDiscussionPhase2.cs    ← Applied in NEON_IMMEDIATE_FIX
20261202140654_AddMachineStaffAssignments.cs   ← NOT applied (deferred)
```

## Baselining Strategy

### Option 1: Full Historical Baseline (RECOMMENDED)

**Insert all migration records up to and including the immediate fix migrations.**

#### Pros
- Complete migration history for audit trail
- Future migrations will work correctly
- Matches development/local database state
- Clear documentation of what was applied and when

#### Cons
- Cannot verify if early migrations match current schema exactly
- Some early migrations may have been modified after initial application
- Timestamps will be artificial (baseline date, not original dates)

#### Implementation
```sql
-- Insert all migrations through Phase 2 (excludes machine_staff_assignments)
INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES
    ('20241112051940_AddSpecialities', '8.0.0'),
    ('20241112154324_CreateTables', '8.0.0'),
    ('20241112154542_AddCascadeDelete', '8.0.0'),
    ('20241112155231_RemoveWrongRelations', '8.0.0'),
    ('20241112160056_AddFirstAndLastNameToRadiologists', '8.0.0'),
    ('20241112160345_AddNameField', '8.0.0'),
    ('20241116140044_AddBreakLogIdToTokens', '8.0.0'),
    ('20241117150039_AddConsultationTypes', '8.0.0'),
    ('20241118143701_UpdateConsultationRequest', '8.0.0'),
    ('20241118170057_AddConsultationStatus', '8.0.0'),
    ('20261130161340_AddTokenBreakAdjustments', '8.0.0'),
    ('20261201132227_AddExpertDiscussionPhase2', '8.0.0');
```

---

### Option 2: Snapshot Baseline

**Create a NEW migration that represents the current production state.**

#### Pros
- Accurate representation of actual production schema
- No assumptions about historical migrations
- Clean starting point for future migrations

#### Cons
- Loses historical context
- Requires generating new migration file
- Must reconcile with existing migrations in codebase
- Development/staging databases may become inconsistent

#### Implementation
1. Generate snapshot migration:
   ```bash
   dotnet ef migrations add ProductionBaseline_2024MMDD
   ```

2. Manually edit migration to match production exactly
3. Insert single baseline record:
   ```sql
   INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
   VALUES ('20241XXX_ProductionBaseline_2024MMDD', '8.0.0');
   ```

---

### Option 3: Minimal Baseline (NOT RECOMMENDED)

**Insert only the two immediate fix migrations.**

#### Pros
- Minimal changes to production
- Only records what we know for certain

#### Cons
- Future migrations will fail (EF will try to create existing tables)
- Does not solve the core problem
- Will require manual intervention on next migration

---

## Recommended Approach: Full Historical Baseline

### Step 1: Pre-Baseline Verification

Run this query to verify current production state:

```sql
-- Verify all 20 expected tables exist
SELECT 
    COUNT(*) as table_count,
    CASE 
        WHEN COUNT(*) = 20 THEN 'PASS'
        ELSE 'FAIL: Expected 20 tables'
    END as verification
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_type = 'BASE TABLE';

-- Verify Phase 2 columns exist
SELECT 
    COUNT(*) as phase2_columns,
    CASE 
        WHEN COUNT(*) = 5 THEN 'PASS'
        ELSE 'FAIL: Expected 5 Phase 2 columns'
    END as verification
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt');

-- Verify new tables exist
SELECT 
    table_name,
    'EXISTS' as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('active_discussion_assignments', 'token_break_adjustments');
```

### Step 2: Apply Baseline (Transaction-Wrapped)

**File: `NEON_MIGRATION_BASELINE.sql`**

```sql
-- ============================================================================
-- NEON PRODUCTION MIGRATION HISTORY BASELINE
-- ============================================================================
-- Purpose: Establish migration history baseline for existing production schema
-- WARNING: This assumes NEON_IMMEDIATE_FIX.sql was successfully applied
-- DO NOT RUN without DBA approval and verification
-- ============================================================================

BEGIN;

-- Verify __EFMigrationsHistory is empty
DO $$
DECLARE
    existing_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO existing_count FROM "__EFMigrationsHistory";
    
    IF existing_count > 0 THEN
        RAISE EXCEPTION 'Migration history is not empty (% records found). Baseline aborted.', existing_count;
    END IF;
    
    RAISE NOTICE 'Verified: Migration history is empty, proceeding with baseline';
END $$;

-- Insert historical migrations baseline
INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES
    ('20241112051940_AddSpecialities', '8.0.0'),
    ('20241112154324_CreateTables', '8.0.0'),
    ('20241112154542_AddCascadeDelete', '8.0.0'),
    ('20241112155231_RemoveWrongRelations', '8.0.0'),
    ('20241112160056_AddFirstAndLastNameToRadiologists', '8.0.0'),
    ('20241112160345_AddNameField', '8.0.0'),
    ('20241116140044_AddBreakLogIdToTokens', '8.0.0'),
    ('20241117150039_AddConsultationTypes', '8.0.0'),
    ('20241118143701_UpdateConsultationRequest', '8.0.0'),
    ('20241118170057_AddConsultationStatus', '8.0.0'),
    ('20261130161340_AddTokenBreakAdjustments', '8.0.0'),
    ('20261201132227_AddExpertDiscussionPhase2', '8.0.0');

-- Verify correct number of records inserted
DO $$
DECLARE
    inserted_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO inserted_count FROM "__EFMigrationsHistory";
    
    IF inserted_count != 12 THEN
        RAISE EXCEPTION 'Expected 12 migration records, found %. Baseline aborted.', inserted_count;
    END IF;
    
    RAISE NOTICE 'VERIFICATION PASSED: 12 migration records inserted successfully';
END $$;

COMMIT;

-- ============================================================================
-- POST-BASELINE VERIFICATION
-- ============================================================================
SELECT 
    "MigrationId",
    "ProductVersion",
    'Baseline applied' as status
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId";
```

### Step 3: Post-Baseline Verification

```sql
-- Verify baseline applied correctly
SELECT 
    COUNT(*) as migration_count,
    MIN("MigrationId") as earliest_migration,
    MAX("MigrationId") as latest_migration,
    CASE 
        WHEN COUNT(*) = 12 THEN 'PASS: Baseline complete'
        ELSE 'FAIL: Expected 12 migrations'
    END as verification
FROM "__EFMigrationsHistory";

-- List all migrations
SELECT 
    "MigrationId",
    "ProductVersion"
FROM "__EFMigrationsHistory"
ORDER BY "MigrationId";
```

### Step 4: Test Future Migrations

After baseline is applied:

1. **In development environment**, verify next migration works:
   ```bash
   dotnet ef database update
   ```

2. **Should apply only `20261202140654_AddMachineStaffAssignments`** (if running deferred features)

3. **Should NOT attempt to recreate existing tables**

## Handling Deferred Features

### When applying `NEON_DEFERRED_FEATURES.sql`:

**Before applying deferred features**, insert the corresponding migration record:

```sql
BEGIN;

-- Apply NEON_DEFERRED_FEATURES.sql first
-- (creates machine_staff_assignments table)

-- Then insert migration record
INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES ('20261202140654_AddMachineStaffAssignments', '8.0.0');

COMMIT;
```

### For PasswordResetTokens:

Since `PasswordResetTokens` has **NO migration file**, you have two options:

1. **Create migration file** in codebase to match what was applied:
   ```bash
   dotnet ef migrations add AddPasswordResetTokens
   # Then manually edit to match NEON_DEFERRED_FEATURES.sql
   ```

2. **Document as manual table** and exclude from EF migrations:
   ```csharp
   // In DbContext OnModelCreating
   modelBuilder.Entity<PasswordResetToken>().ToTable("PasswordResetTokens", t => t.ExcludeFromMigrations());
   ```

## Risks and Mitigations

### Risk 1: Schema Mismatch
**Scenario**: Historical migrations don't exactly match current production schema

**Mitigation**:
- Run comprehensive schema comparison (use `NEON_POST_CHECK.sql`)
- Document any known deviations
- Consider Option 2 (Snapshot Baseline) if significant mismatches found

### Risk 2: Development/Production Drift
**Scenario**: Local development databases have different migration history

**Mitigation**:
- Apply same baseline script to staging/development environments
- OR reset development databases from production backup
- Document baseline date and reason

### Risk 3: Future Migration Conflicts
**Scenario**: New migrations attempt to modify objects that differ from EF expectations

**Mitigation**:
- Always test migrations in staging environment first
- Use `dotnet ef migrations script` to review SQL before applying
- Maintain detailed schema documentation

## Post-Baseline Maintenance

### For All Future Migrations:

1. **Generate migration in development**:
   ```bash
   dotnet ef migrations add <MigrationName>
   ```

2. **Review generated SQL**:
   ```bash
   dotnet ef migrations script <PreviousMigration> <NewMigration>
   ```

3. **Test in staging** (with baseline applied)

4. **Apply to production**:
   ```bash
   dotnet ef database update
   ```
   
   OR execute generated SQL script manually

5. **Verify migration history**:
   ```sql
   SELECT * FROM "__EFMigrationsHistory" ORDER BY "MigrationId";
   ```

## Rollback Plan

If baseline causes issues:

```sql
BEGIN;

-- Remove all baseline records
DELETE FROM "__EFMigrationsHistory"
WHERE "MigrationId" IN (
    '20241112051940_AddSpecialities',
    '20241112154324_CreateTables',
    '20241112154542_AddCascadeDelete',
    '20241112155231_RemoveWrongRelations',
    '20241112160056_AddFirstAndLastNameToRadiologists',
    '20241112160345_AddNameField',
    '20241116140044_AddBreakLogIdToTokens',
    '20241117150039_AddConsultationTypes',
    '20241118143701_UpdateConsultationRequest',
    '20241118170057_AddConsultationStatus',
    '20261130161340_AddTokenBreakAdjustments',
    '20261201132227_AddExpertDiscussionPhase2'
);

-- Verify empty
SELECT COUNT(*) FROM "__EFMigrationsHistory"; -- Should be 0

COMMIT;
```

## Decision Required

**DBA/Project Lead must decide**: Which baselining approach to use?

- ✅ **Option 1 (Recommended)**: Full Historical Baseline
- ⬜ **Option 2**: Snapshot Baseline  
- ❌ **Option 3**: Minimal Baseline (not recommended)

**Next Steps**:
1. Review this plan with DBA and development team
2. Choose baseline approach
3. Execute `NEON_MIGRATION_BASELINE.sql` (provided above for Option 1)
4. Run post-baseline verification queries
5. Test next migration in staging environment
6. Update project documentation with baseline decision and date

## References

- EF Core Migrations Documentation: https://learn.microsoft.com/en-us/ef/core/managing-schemas/migrations/
- `NEON_IMMEDIATE_FIX.sql` - Applied schema changes
- `NEON_POST_CHECK.sql` - Current schema verification
- `NEON_SCHEMA_MISMATCH_INVESTIGATION.md` - Original investigation
