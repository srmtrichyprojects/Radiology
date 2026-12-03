# Neon Production Recovery Plan

## Overview

This document provides recovery procedures for potential issues during or after applying `NEON_IMMEDIATE_FIX.sql` to the Neon production database.

**DO NOT use this plan unless a problem has occurred.** This is a contingency reference only.

## Pre-Execution Requirements

Before applying any recovery steps:

1. ✅ **Stop application traffic** to the database (if possible)
2. ✅ **Create fresh backup** of current database state
3. ✅ **Document exact error messages** and symptoms
4. ✅ **Identify which step failed** (see failure scenarios below)
5. ✅ **Notify DBA and development team** before recovery attempt

## Failure Scenarios

### Scenario 1: Transaction Failed During NEON_IMMEDIATE_FIX.sql

**Symptoms**:
- Error message during script execution
- Transaction automatically rolled back
- Database state unchanged (all checks in `NEON_PRE_CHECK.sql` still match)

**Cause**: Verification failed or constraint violation

**Recovery**:
```sql
-- No action needed - transaction automatically rolled back
-- Database is in original state

-- 1. Verify rollback complete
SELECT COUNT(*) FROM "__EFMigrationsHistory"; -- Should match pre-migration count

-- 2. Check tables still in original state
SELECT COUNT(*) FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 'RequestedDurationMinutes', 'StartedAt');
-- Should return 0 (columns not added)

SELECT COUNT(*) FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('active_discussion_assignments', 'token_break_adjustments');
-- Should return 0 (tables not created)
```

**Next Steps**:
1. Review error message to identify root cause
2. Fix underlying issue (missing dependency table, constraint violation, etc.)
3. Re-run `NEON_PRE_CHECK.sql` to verify state
4. Re-attempt `NEON_IMMEDIATE_FIX.sql`

---

### Scenario 2: Partial Table Creation (Script Interrupted)

**Symptoms**:
- Script execution stopped mid-way (network issue, manual cancel, timeout)
- Some objects created, others missing
- Transaction may or may not have committed

**Cause**: External interruption during execution

**Diagnosis**:
```sql
-- Check which objects exist
SELECT 
    'consultation_requests.StartedAt' as object,
    CASE WHEN EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'consultation_requests' 
        AND column_name = 'StartedAt'
    ) THEN 'EXISTS' ELSE 'MISSING' END as status
UNION ALL
SELECT 
    'active_discussion_assignments table',
    CASE WHEN EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'active_discussion_assignments'
    ) THEN 'EXISTS' ELSE 'MISSING' END
UNION ALL
SELECT 
    'token_break_adjustments table',
    CASE WHEN EXISTS (
        SELECT 1 FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'token_break_adjustments'
    ) THEN 'EXISTS' ELSE 'MISSING' END;
```

**Recovery Option A: Complete the Migration**

If some objects were created but not all:

1. Re-run `NEON_IMMEDIATE_FIX.sql` - **Script is idempotent and will skip existing objects**
2. Verify with `NEON_POST_CHECK.sql`

**Recovery Option B: Full Rollback**

If you want to return to original state:

```sql
BEGIN;

-- Remove columns from consultation_requests (if added)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverCategory') THEN
        ALTER TABLE consultation_requests DROP COLUMN "DutyCoverCategory";
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'DutyCoverPersonId') THEN
        ALTER TABLE consultation_requests DROP COLUMN "DutyCoverPersonId";
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'EndedAt') THEN
        ALTER TABLE consultation_requests DROP COLUMN "EndedAt";
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'RequestedDurationMinutes') THEN
        ALTER TABLE consultation_requests DROP COLUMN "RequestedDurationMinutes";
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'consultation_requests' AND column_name = 'StartedAt') THEN
        ALTER TABLE consultation_requests DROP COLUMN "StartedAt";
    END IF;
END $$;

-- Drop active_discussion_assignments table (if created)
DROP TABLE IF EXISTS active_discussion_assignments CASCADE;

-- Drop token_break_adjustments table (if created)
DROP TABLE IF EXISTS token_break_adjustments CASCADE;

COMMIT;

-- Verify rollback
-- Run NEON_PRE_CHECK.sql - should match original state
```

---

### Scenario 3: Verification Failed After Schema Changes

**Symptoms**:
- Schema objects created successfully
- Verification step raised exception
- Transaction rolled back automatically

**Cause**: Missing index, constraint, or unexpected schema state

**Recovery**:
```sql
-- No action needed - transaction automatically rolled back
-- Database returned to original state

-- Investigate why verification failed
-- Run diagnostic queries from NEON_POST_CHECK.sql selectively
```

**Next Steps**:
1. Identify which verification check failed
2. Investigate root cause (dependency missing, naming mismatch, etc.)
3. Fix issue in script or database
4. Re-attempt migration

---

### Scenario 4: Migration Applied but Application Errors Persist

**Symptoms**:
- `NEON_IMMEDIATE_FIX.sql` completed successfully
- `NEON_POST_CHECK.sql` shows all objects exist
- Application still throws SQLSTATE 42703 or other errors

**Cause**: Application not restarted, caching issue, or different error root cause

**Diagnosis**:
```sql
-- Verify StartedAt column exists and is accessible
SELECT 
    "Id",
    "StartedAt"
FROM consultation_requests
WHERE "StartedAt" IS NOT NULL
LIMIT 5;

-- Check if column is actually accessible by application user
-- (Connect as application user and run query)
SELECT current_user; -- Verify you're using correct role
SELECT "StartedAt" FROM consultation_requests LIMIT 1;
```

**Recovery Steps**:
1. **Restart application servers** (may be using stale schema cache)
2. **Verify database connection string** points to correct database
3. **Check application user permissions**:
   ```sql
   -- Grant SELECT on new columns (if needed)
   GRANT SELECT ON consultation_requests TO application_user;
   GRANT SELECT, INSERT, UPDATE, DELETE ON active_discussion_assignments TO application_user;
   GRANT SELECT, INSERT, UPDATE, DELETE ON token_break_adjustments TO application_user;
   ```
4. **Review application logs** for actual error (may be different than expected)

**No Rollback Needed** - Schema is correct, issue is external

---

### Scenario 5: Data Corruption or Loss Detected

**Symptoms**:
- Row counts changed after migration
- Data missing from existing tables
- Foreign key violations in existing data

**Cause**: Should NOT occur (migration is additive only), but if detected:

**Immediate Action**:
```sql
-- Count rows in critical tables
SELECT 'consultation_requests' as table_name, COUNT(*) as row_count FROM consultation_requests
UNION ALL
SELECT 'users', COUNT(*) FROM users
UNION ALL
SELECT 'tokens', COUNT(*) FROM tokens
UNION ALL
SELECT 'BreakLogs', COUNT(*) FROM "BreakLogs";

-- Compare against pre-migration counts (from NEON_PRE_CHECK.sql output)
```

**Recovery**:
1. ⚠️ **STOP IMMEDIATELY** - Do not proceed
2. ⚠️ **Restore from backup** taken before migration
3. ⚠️ **Report to DBA** - Investigate why data loss occurred
4. ⚠️ **Do NOT re-run migration** until root cause identified

---

### Scenario 6: Foreign Key Constraint Violations After Migration

**Symptoms**:
- Migration completed
- Application cannot insert into new tables
- Foreign key constraint errors

**Cause**: Referenced tables missing, incorrect constraint definitions

**Diagnosis**:
```sql
-- Check if all referenced tables exist
SELECT 
    table_name,
    'EXISTS' as status
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN ('consultation_requests', 'users', 'tokens', 'BreakLogs')
ORDER BY table_name;

-- Check foreign key constraints
SELECT 
    tc.table_name,
    tc.constraint_name,
    ccu.table_name AS referenced_table,
    rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.referential_constraints rc 
    ON tc.constraint_name = rc.constraint_name
JOIN information_schema.constraint_column_usage ccu 
    ON rc.unique_constraint_name = ccu.constraint_name
WHERE tc.table_name IN ('active_discussion_assignments', 'token_break_adjustments')
AND tc.constraint_type = 'FOREIGN KEY';
```

**Recovery**:

If constraint definitions are correct but references are invalid:
```sql
-- Check for orphaned references (should return 0 rows)
-- For active_discussion_assignments
SELECT ada.* 
FROM active_discussion_assignments ada
LEFT JOIN consultation_requests cr ON ada."ConsultationRequestId" = cr."Id"
WHERE cr."Id" IS NULL;

SELECT ada.* 
FROM active_discussion_assignments ada
LEFT JOIN users u ON ada."UserId" = u."Id"
WHERE u."Id" IS NULL;

-- For token_break_adjustments
SELECT tba.* 
FROM token_break_adjustments tba
LEFT JOIN tokens t ON tba."TokenId" = t."Id"
WHERE t."Id" IS NULL;

SELECT tba.* 
FROM token_break_adjustments tba
LEFT JOIN "BreakLogs" bl ON tba."BreakLogId" = bl."Id"
WHERE bl."Id" IS NULL;
```

If orphaned data found:
```sql
-- Should NOT happen (new tables should be empty)
-- If found, delete orphaned records
DELETE FROM active_discussion_assignments WHERE "Id" IN (/* orphaned IDs */);
DELETE FROM token_break_adjustments WHERE "Id" IN (/* orphaned IDs */);
```

---

## Full Database Restore from Backup

**Use only as last resort when other recovery methods fail.**

### Prerequisites
- Valid backup file from before migration attempt
- Database credentials and access
- Downtime window (application must be offline)

### Restore Steps (Neon Console)

1. **Navigate to Neon Console** (https://console.neon.tech/)
2. **Select Project** containing `neondb` database
3. **Go to Branches** → Select branch
4. **Click "Restore"** or use point-in-time recovery
5. **Select timestamp** from before migration execution
6. **Confirm restore** (this will overwrite current database)

### Post-Restore Verification

```sql
-- Verify restored state matches pre-migration
-- Run NEON_PRE_CHECK.sql

-- Verify critical data intact
SELECT COUNT(*) as consultation_requests FROM consultation_requests;
SELECT COUNT(*) as users FROM users;
SELECT COUNT(*) as tokens FROM tokens;

-- Verify migration history
SELECT COUNT(*) as migration_count FROM "__EFMigrationsHistory";
```

### After Restore

1. **Document what went wrong** during original migration attempt
2. **Review error logs** and symptoms
3. **Fix root cause** before re-attempting migration
4. **Test migration in staging environment** first
5. **Schedule new migration window** when issue is resolved

---

## Preventive Measures for Next Attempt

Before re-running `NEON_IMMEDIATE_FIX.sql`:

### 1. Validate Environment
```sql
-- Verify PostgreSQL version
SELECT version();

-- Verify disk space available
SELECT pg_size_pretty(pg_database_size('neondb')) as database_size;

-- Verify no active transactions blocking
SELECT * FROM pg_stat_activity WHERE datname = 'neondb';
```

### 2. Test in Staging First
- Clone production database to staging
- Apply `NEON_IMMEDIATE_FIX.sql` in staging
- Run `NEON_POST_CHECK.sql`
- Test application against staging
- Document any issues

### 3. Plan Rollback Window
- Schedule migration during low-traffic period
- Ensure backup is available and tested
- Have rollback scripts ready (from this document)
- Allocate 2x estimated time for execution

### 4. Monitor During Execution
- Watch transaction logs
- Monitor disk space
- Check for lock contention
- Have DBA available for immediate response

---

## Emergency Contacts

**Before executing recovery steps, contact:**

1. **Database Administrator**: [Name/Contact]
2. **DevOps Lead**: [Name/Contact]
3. **Backend Lead**: [Name/Contact]
4. **Neon Support**: support@neon.tech (if Neon-specific issue)

---

## Recovery Decision Tree

```
Problem Occurred
│
├─ Script execution failed with error
│  └─ Transaction rolled back automatically
│     └─ ✅ No action needed, investigate error, re-attempt
│
├─ Script interrupted mid-execution
│  ├─ Partial objects created
│  │  ├─ Want to complete migration
│  │  │  └─ ✅ Re-run NEON_IMMEDIATE_FIX.sql (idempotent)
│  │  └─ Want to rollback
│  │     └─ ✅ Use Scenario 2 Recovery Option B
│  │
├─ Migration succeeded but application errors persist
│  └─ ✅ Use Scenario 4 (restart app, check permissions)
│
├─ Data loss or corruption detected
│  └─ ⚠️ STOP, restore from backup (Scenario 5)
│
└─ Constraint violations after migration
   └─ ✅ Use Scenario 6 (diagnose FK issues)
```

---

## Post-Recovery Checklist

After any recovery action:

- [ ] Run `NEON_PRE_CHECK.sql` or `NEON_POST_CHECK.sql` as appropriate
- [ ] Verify row counts match expected values
- [ ] Test critical application functionality
- [ ] Review application logs for errors
- [ ] Document what happened and resolution steps taken
- [ ] Update migration plan based on lessons learned
- [ ] Notify stakeholders of resolution

---

## References

- `NEON_IMMEDIATE_FIX.sql` - Original migration script
- `NEON_PRE_CHECK.sql` - Pre-migration verification
- `NEON_POST_CHECK.sql` - Post-migration verification
- `MIGRATION_HISTORY_BASELINE_PLAN.md` - Migration history strategy
- `NEON_SCHEMA_MISMATCH_INVESTIGATION.md` - Original investigation
