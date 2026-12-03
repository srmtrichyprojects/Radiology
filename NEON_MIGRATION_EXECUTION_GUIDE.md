# Neon Production Migration Execution Guide

## Executive Summary

This guide provides step-by-step instructions for fixing **SQLSTATE 42703 production errors** in the Neon database by applying missing schema changes.

**Problem**: Neon production database missing 5 columns and 2 tables, causing application failures  
**Solution**: Apply `NEON_IMMEDIATE_FIX.sql` to add missing schema objects  
**Risk Level**: Medium (additive changes only, transactional, preserves all data)  
**Estimated Duration**: 5-10 minutes execution + verification  

---

## Files Overview

| File | Purpose | When to Use |
|------|---------|-------------|
| `NEON_PRE_CHECK.sql` | Verify database state before migration | **Run first** |
| `NEON_IMMEDIATE_FIX.sql` | Apply critical schema fixes | **Main migration** |
| `NEON_POST_CHECK.sql` | Verify migration success | **Run after migration** |
| `NEON_DEFERRED_FEATURES.sql` | Add non-critical features | **Optional, later** |
| `MIGRATION_HISTORY_BASELINE_PLAN.md` | Fix empty migration history | **After immediate fix** |
| `NEON_RECOVERY_PLAN.md` | Emergency recovery procedures | **If problems occur** |
| This file | Execution instructions | **Read before starting** |

---

## What Will Be Changed

### Immediate Fix (NEON_IMMEDIATE_FIX.sql)

**Adds 5 columns to `consultation_requests`**:
- `DutyCoverCategory` (TEXT NULL)
- `DutyCoverPersonId` (INTEGER NULL)
- `EndedAt` (TIMESTAMPTZ NULL)
- `RequestedDurationMinutes` (INTEGER NULL)
- `StartedAt` (TIMESTAMPTZ NULL) ← **Fixes SQLSTATE 42703 error**

**Creates 2 new tables**:
- `active_discussion_assignments` (5 columns, 2 FKs, 2 indexes)
- `token_break_adjustments` (5 columns, 2 FKs, 2 indexes)

**Data Impact**: ✅ **ZERO** - All changes are additive, no data modified or deleted

---

## Prerequisites

Before starting:

- [ ] **Database backup verified** (Neon automatic backups OR manual backup taken)
- [ ] **Application can tolerate brief read-only mode** (optional but recommended)
- [ ] **DBA and backend lead notified** of migration window
- [ ] **Neon console access available** (for emergency rollback if needed)
- [ ] **Database credentials ready** (psql or pgAdmin connection)
- [ ] **All 7 migration files downloaded** to local machine

---

## Execution Steps

### Step 1: Pre-Migration Verification (5 minutes)

**Connect to Neon database**:
```bash
psql postgresql://[user]:[password]@[host]/neondb?sslmode=require
```

**Run pre-check**:
```bash
\i NEON_PRE_CHECK.sql
```

**Expected output**:
```
CHECK 1: Migration History Status
  migration_count: 0
  status: WARNING: Empty migration history

CHECK 2: consultation_requests Columns
  Missing Phase 2 columns (expected: 5)
  - StartedAt: MISSING
  - EndedAt: MISSING
  - DutyCoverCategory: MISSING
  - DutyCoverPersonId: MISSING
  - RequestedDurationMinutes: MISSING

CHECK 3: active_discussion_assignments Table
  table_status: MISSING (expected before migration)

CHECK 4: token_break_adjustments Table
  table_status: MISSING (expected before migration)

CHECK 5: Dependent Tables
  consultation_requests: OK: EXISTS
  users: OK: EXISTS
  tokens: OK: EXISTS
  BreakLogs: OK: EXISTS

CHECK 7: All Existing Tables (Expected: 18)
  Total: 18 tables
```

**✅ PROCEED** if output matches above  
**🛑 STOP** if any dependent tables missing or unexpected state

---

### Step 2: Apply Immediate Fix (2-5 minutes)

**Optional: Enable application maintenance mode** (prevents new writes during migration)

**Execute migration**:
```bash
\i NEON_IMMEDIATE_FIX.sql
```

**Watch for**:
- `NOTICE: Added column...` messages (5 times)
- `NOTICE: Created table...` messages (2 times)
- `NOTICE: Added FK constraint...` messages (4 times)
- `NOTICE: Created index...` messages (4 times)
- `NOTICE: VERIFICATION PASSED` ← **Critical success message**
- `COMMIT` ← **Final confirmation**

**Expected output**:
```
BEGIN
NOTICE: Added column DutyCoverCategory to consultation_requests
NOTICE: Added column DutyCoverPersonId to consultation_requests
NOTICE: Added column EndedAt to consultation_requests
NOTICE: Added column RequestedDurationMinutes to consultation_requests
NOTICE: Added column StartedAt to consultation_requests
NOTICE: Created table active_discussion_assignments
NOTICE: Added FK constraint to consultation_requests
NOTICE: Added FK constraint to users
NOTICE: Created unique index IX_active_discussion_assignments_UserId
NOTICE: Created index IX_active_discussion_assignments_ConsultationRequestId
NOTICE: Created table token_break_adjustments
NOTICE: Added FK constraint to tokens
NOTICE: Added FK constraint to BreakLogs
NOTICE: Created unique index IX_token_break_adjustments_token_break
NOTICE: Created index IX_token_break_adjustments_BreakLogId
NOTICE: VERIFICATION PASSED - All schema objects created successfully
COMMIT
```

**If you see `ERROR` or `ROLLBACK`**:
- Transaction automatically rolled back
- Database unchanged
- See `NEON_RECOVERY_PLAN.md` Scenario 1
- Do NOT proceed to Step 3

---

### Step 3: Post-Migration Verification (3 minutes)

**Run post-check**:
```bash
\i NEON_POST_CHECK.sql
```

**Expected output summary**:
```
CHECK 1: consultation_requests Phase 2 Columns
  phase2_columns_found: 5
  verification_status: PASS: All 5 Phase 2 columns exist

CHECK 2: active_discussion_assignments Table
  table_status: PASS: Table exists
  fk_count: 2
  index_count: 3 (primary key + 2 indexes)
  verification_status: PASS: Constraints complete

CHECK 3: token_break_adjustments Table
  table_status: PASS: Table exists
  fk_count: 2
  index_count: 3 (primary key + 2 indexes)
  verification_status: PASS: Constraints complete

CHECK 4: Data Integrity
  consultation_requests: [same count as pre-check]
  active_discussion_assignments: 0 (new table)
  token_break_adjustments: 0 (new table)

CHECK 5: Total Tables
  total_tables: 20
  verification_status: PASS: Expected 20 tables

CHECK 6: StartedAt Column
  PASS: Column exists, error should be resolved
  Test query succeeded without SQLSTATE 42703
```

**✅ PROCEED to Step 4** if all checks PASS  
**🛑 STOP** if any checks fail - See `NEON_RECOVERY_PLAN.md`

---

### Step 4: Application Testing (5-10 minutes)

**Re-enable application** (if maintenance mode was enabled)

**Test critical functionality**:

1. **Test Expert Discussion Expiration** (the failing code path):
   - Wait for scheduled job to run, OR
   - Manually trigger `AutoCompleteExpiredDiscussionsAsync()` via admin endpoint
   - **Expected**: No SQLSTATE 42703 errors in logs

2. **Test consultation request creation**:
   - Create new consultation request via API or UI
   - Verify new Phase 2 columns accessible (may be NULL initially)

3. **Monitor application logs**:
   ```bash
   # Look for SQLSTATE errors
   grep -i "SQLSTATE" application.log
   grep -i "42703" application.log
   
   # Should find no new occurrences after migration timestamp
   ```

4. **Test token break adjustments** (if feature is active):
   - Create/view token break adjustments
   - Verify no foreign key errors

**✅ SUCCESS** if no errors after 10 minutes of testing  
**⚠️ INVESTIGATE** if errors persist - See `NEON_RECOVERY_PLAN.md` Scenario 4

---

### Step 5: Migration History Baseline (Optional but Recommended)

**Problem**: `__EFMigrationsHistory` is still empty after immediate fix

**Impact**: Future EF Core migrations may fail or behave unpredictably

**Solution**: Apply migration history baseline

**Read full plan**: `MIGRATION_HISTORY_BASELINE_PLAN.md`

**Quick baseline (if approved by DBA)**:
```sql
BEGIN;

-- Verify empty
SELECT COUNT(*) FROM "__EFMigrationsHistory"; -- Should be 0

-- Insert baseline (12 migrations)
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

-- Verify
SELECT COUNT(*) FROM "__EFMigrationsHistory"; -- Should be 12

COMMIT;
```

**⚠️ Recommendation**: Defer this to separate maintenance window if unsure

---

## Deferred Features (Future)

**When to apply**: After immediate fix is stable and business approves features

**File**: `NEON_DEFERRED_FEATURES.sql`

**Adds**:
- `PasswordResetTokens` table (password reset feature)
- `machine_staff_assignments` table (machine staff management feature)

**NOT required** to fix current production errors

---

## Rollback Procedures

### If Migration Failed (Transaction Rolled Back)
**No action needed** - database automatically returned to original state

### If Need to Rollback After Successful Migration
**See**: `NEON_RECOVERY_PLAN.md` Scenario 2, Recovery Option B

**Quick rollback** (use with caution):
```sql
BEGIN;

-- Remove added columns
ALTER TABLE consultation_requests DROP COLUMN IF EXISTS "DutyCoverCategory";
ALTER TABLE consultation_requests DROP COLUMN IF EXISTS "DutyCoverPersonId";
ALTER TABLE consultation_requests DROP COLUMN IF EXISTS "EndedAt";
ALTER TABLE consultation_requests DROP COLUMN IF EXISTS "RequestedDurationMinutes";
ALTER TABLE consultation_requests DROP COLUMN IF EXISTS "StartedAt";

-- Drop new tables
DROP TABLE IF EXISTS active_discussion_assignments CASCADE;
DROP TABLE IF EXISTS token_break_adjustments CASCADE;

COMMIT;

-- Verify rollback
\i NEON_PRE_CHECK.sql
```

**⚠️ Warning**: Only use rollback if migration caused unforeseen issues

---

## Troubleshooting

### Script fails with "table does not exist"
**Cause**: Dependent table missing (consultation_requests, users, tokens, BreakLogs)  
**Fix**: Check `NEON_PRE_CHECK.sql` output, verify all dependent tables exist

### Script fails with "permission denied"
**Cause**: Database user lacks CREATE/ALTER permissions  
**Fix**: Connect as superuser or grant necessary permissions

### Script succeeds but application still errors
**Cause**: Application not restarted, using stale schema cache  
**Fix**: Restart application servers, verify connection string points to correct database

### Verification fails with "missing index"
**Cause**: Index creation failed silently  
**Fix**: Check PostgreSQL logs, manually create missing index, re-run verification

### Full troubleshooting guide
**See**: `NEON_RECOVERY_PLAN.md` for all scenarios

---

## Success Criteria

Migration is successful when:

- ✅ `NEON_POST_CHECK.sql` shows all checks PASS
- ✅ Application logs show no SQLSTATE 42703 errors after migration
- ✅ Expert discussion expiration service runs without errors
- ✅ Consultation requests can be created/viewed normally
- ✅ Database row counts unchanged from pre-migration
- ✅ No foreign key constraint violations in logs

---

## Post-Migration Tasks

After successful migration:

1. **Update documentation**:
   - [ ] Record migration date and time in project docs
   - [ ] Update database schema documentation
   - [ ] Note migration history baseline decision (if applied)

2. **Monitor production**:
   - [ ] Watch application logs for 24 hours
   - [ ] Monitor expert discussion functionality
   - [ ] Check for any unexpected errors

3. **Team communication**:
   - [ ] Notify team migration is complete
   - [ ] Share `NEON_POST_CHECK.sql` output with DBA
   - [ ] Document any issues encountered and resolutions

4. **Future planning**:
   - [ ] Schedule deferred features migration (if desired)
   - [ ] Plan migration history baseline (if not done yet)
   - [ ] Review migration process for improvements

---

## Emergency Contacts

**Before starting migration, ensure these contacts are available:**

- **DBA**: [Name/Contact]
- **Backend Lead**: [Name/Contact]
- **DevOps**: [Name/Contact]
- **On-call Engineer**: [Name/Contact]

**Neon Support**: support@neon.tech (if Neon platform issue)

---

## Decision Checklist

Before executing migration:

- [ ] Read this entire guide
- [ ] Review `NEON_IMMEDIATE_FIX.sql` contents
- [ ] Verify backup available (Neon console → Backups)
- [ ] Schedule migration window (recommend low-traffic period)
- [ ] Notify stakeholders of migration window
- [ ] Prepare rollback plan if needed
- [ ] Have `NEON_RECOVERY_PLAN.md` open and ready
- [ ] Test database connection and credentials
- [ ] Verify all 7 migration files downloaded
- [ ] Get DBA/lead approval to proceed

**Once checklist complete: Proceed to Step 1**

---

## Quick Reference

**Immediate Fix Contents**:
- 5 columns added to consultation_requests
- 2 new tables created
- 4 foreign keys added
- 4 indexes created
- All changes transactional and idempotent
- Zero data modifications

**Migration Time**: 2-5 minutes  
**Verification Time**: 3-5 minutes  
**Total Downtime** (optional): 0-10 minutes  
**Risk Level**: Medium (additive only, fully reversible)  
**Success Rate**: High (transaction-wrapped, pre-verified)

**Files Order**:
1. NEON_PRE_CHECK.sql ← READ-ONLY verification
2. NEON_IMMEDIATE_FIX.sql ← Main migration (transactional)
3. NEON_POST_CHECK.sql ← READ-ONLY verification
4. MIGRATION_HISTORY_BASELINE_PLAN.md ← Optional follow-up
5. NEON_DEFERRED_FEATURES.sql ← Optional future features

---

## Related Documents

- `NEON_SCHEMA_MISMATCH_INVESTIGATION.md` - Original investigation and root cause analysis
- `MIGRATION_QUICK_REFERENCE.txt` - Quick lookup of missing components
- `PRODUCTION_API_FAILURE_INVESTIGATION_REPORT.md` - Original error analysis
- `STARTEDAT_ERROR_ANALYSIS.md` - Specific StartedAt column investigation

---

**Last Updated**: 2024-12-02  
**Version**: 1.0  
**Author**: Database Migration Team  
**Status**: Ready for Production Execution
