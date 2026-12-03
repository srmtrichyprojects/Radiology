# Assumptions and Requirements - Production Migration

## ⚠️ CRITICAL DISCLAIMER

This migration script has **NOT been tested against actual Neon production database**. It is based on:
- Entity definitions in codebase
- EF Core migration files
- DbContext configuration
- Model snapshot

**Production readiness requires**:
1. ✅ Running `NEON_TYPE_VERIFICATION.sql` against actual Neon database
2. ✅ Confirming all primary key types match expectations
3. ✅ Testing in staging environment (if available)
4. ✅ DBA review and approval
5. ✅ Verified backup available

---

## Assumptions About Neon Production Schema

### PRIMARY KEY TYPE ASSUMPTIONS (CRITICAL)

The script **WILL ABORT** if these assumptions are wrong:

| Table | Column | Assumed Type | Verification Required |
|-------|--------|--------------|----------------------|
| **consultation_requests** | Id | **TEXT** | 🚨 CRITICAL - Must verify before execution |
| **tokens** | Id | **TEXT** | 🚨 CRITICAL - Must verify before execution |
| **users** | Id | **INTEGER** | 🚨 CRITICAL - Must verify before execution |
| **BreakLogs** | Id | **INTEGER** | 🚨 CRITICAL - Must verify before execution |

**How to Verify**:
```sql
-- Run NEON_TYPE_VERIFICATION.sql in Neon Console
-- Expected output: All types CORRECT with ✅
-- If ANY type mismatch: STOP - Script will fail
```

---

## Assumptions About Existing Schema

### TABLE STATE ASSUMPTIONS

| Assumption | Impact if Wrong | Detection |
|------------|-----------------|-----------|
| `consultation_requests` exists | Script aborts immediately | ✅ Checked in script |
| `users` table exists | FK creation fails | ✅ Checked in Safety Check 0 |
| `tokens` table exists | FK creation fails | ✅ Checked in Safety Check 0 |
| `BreakLogs` table exists | FK creation fails | ✅ Checked in Safety Check 0 |
| `active_discussion_assignments` does NOT exist | Script creates it fresh | ✅ Script handles if exists |
| `token_break_adjustments` does NOT exist | Script creates it fresh | ✅ Script handles if exists |

### COLUMN STATE ASSUMPTIONS

For `consultation_requests` table:

| Column | Assumed State | Impact if Exists with Wrong Type | Detection |
|--------|---------------|-----------------------------------|-----------|
| DutyCoverCategory | Does not exist OR is TEXT NULL | Script aborts with type mismatch error | ✅ Verified in Section 1 |
| DutyCoverPersonId | Does not exist OR is INTEGER NULL | Script aborts with type mismatch error | ✅ Verified in Section 1 |
| EndedAt | Does not exist OR is TIMESTAMPTZ NULL | Script aborts with type mismatch error | ✅ Verified in Section 1 |
| RequestedDurationMinutes | Does not exist OR is INTEGER NULL | Script aborts with type mismatch error | ✅ Verified in Section 1 |
| StartedAt | Does not exist OR is TIMESTAMPTZ NULL | Script aborts with type mismatch error | ✅ Verified in Section 1 |

**Safety**: Script will NOT silently skip columns with wrong types - it will abort transaction

---

## Assumptions About PostgreSQL Version

| Assumption | Reason | Impact if Wrong |
|------------|--------|-----------------|
| PostgreSQL 12+ | Uses TIMESTAMPTZ, information_schema queries | Syntax errors possible on older versions |
| Supports SERIAL | Auto-increment primary keys | Alternative: GENERATED ALWAYS AS IDENTITY |
| Supports TEXT type | Used for ConsultationRequestId, TokenId | Should work on all modern versions |
| Constraint name length limit: 63 chars | EF uses ~ truncation | Assumed standard PostgreSQL limit |

**Neon typically runs**: PostgreSQL 14-16 ✅ (should be compatible)

---

## Assumptions About Data State

### ROW COUNT ASSUMPTIONS

| Table | Assumed Data | Impact if Wrong | Mitigation |
|-------|--------------|-----------------|------------|
| consultation_requests | Has existing rows | None - columns added as NULL | ✅ Safe |
| active_discussion_assignments | Empty (new table) | None - will be populated by app | ✅ Safe |
| token_break_adjustments | Empty (new table) | None - will be populated by app | ✅ Safe |

### DATA INTEGRITY ASSUMPTIONS

| Assumption | Why Important | Verification |
|------------|---------------|--------------|
| No orphaned data in existing tables | FKs require referential integrity | Not checked - assumes clean data |
| consultation_requests.Id values are TEXT strings | Used as FK target | ✅ Checked via type verification |
| tokens.Id values are TEXT strings | Used as FK target | ✅ Checked via type verification |
| users.Id values are INTEGERs | Used as FK target | ✅ Checked via type verification |
| BreakLogs.Id values are INTEGERs | Used as FK target | ✅ Checked via type verification |

---

## Assumptions About Neon Platform

### NEON-SPECIFIC ASSUMPTIONS

| Assumption | Impact if Wrong | Confidence |
|------------|-----------------|------------|
| Standard PostgreSQL syntax supported | Script won't run | ✅ High - Neon uses standard Postgres |
| Transaction support (BEGIN/COMMIT) | Can't rollback on error | ✅ High - Basic Postgres feature |
| DO $$ blocks supported | Script won't run | ✅ High - Standard PL/pgSQL |
| information_schema views available | Can't verify schema | ✅ High - Standard Postgres |
| pg_indexes view available | Can't verify indexes | ✅ High - Standard Postgres |
| RAISE NOTICE supported | No feedback messages | ✅ High - Standard PL/pgSQL |
| RAISE EXCEPTION aborts transaction | Manual rollback needed | ✅ High - Standard PL/pgSQL |

**Confidence Level**: HIGH - Neon is PostgreSQL-compatible

---

## Assumptions About EF Core Migrations

### MIGRATION FILE ASSUMPTIONS

| Assumption | Basis | Verification |
|------------|-------|--------------|
| 20261201132227_AddExpertDiscussionPhase2.cs is accurate | Read from codebase | ✅ Verified in this session |
| 20261130161340_AddTokenBreakAdjustments.cs is accurate | Read from codebase | ✅ Verified in this session |
| Constraint names match EF-generated names exactly | Copied from migration files | ✅ Verified in this session |
| Delete behaviors (CASCADE/RESTRICT) match migrations | Copied from migration files | ✅ Verified in this session |
| Index names match EF-generated names exactly | Copied from migration files | ✅ Verified in this session |

### CONSTRAINT NAME TRUNCATION

| Assumption | Basis | Impact if Wrong |
|------------|-------|-----------------|
| `FK_active_discussion_assignments_consultation_requests_Consult~` is correct truncated name | From actual EF migration file | Constraint exists but with different name - manual intervention needed |
| PostgreSQL truncates at 63 chars with ~ suffix | Standard EF Core behavior | Should match, but script verifies |

---

## Assumptions NOT Verified by Script

### THESE COULD CAUSE ISSUES

| Assumption | Why Not Verified | Risk Level | Mitigation |
|------------|------------------|------------|------------|
| No manual schema changes in production | Can't detect without full schema diff | MEDIUM | Test in staging first |
| consultation_requests has no extra columns conflicting with Phase 2 names | Would cause ADD COLUMN error | LOW | Error is clear if happens |
| No existing constraints with same names | Would cause constraint creation error | LOW | Script detects and reports |
| No existing indexes with same names | Would cause index creation error | LOW | Script detects and reports |
| Application is compatible with new schema immediately | Can't verify without app testing | MEDIUM | Test in staging first |
| No active transactions modifying these tables during migration | Could cause lock timeouts | MEDIUM | Execute during maintenance window |
| Database has sufficient disk space for new indexes | Could cause out-of-space error | LOW | Indexes on empty tables are small |

---

## Requirements Before Production Execution

### MANDATORY REQUIREMENTS ✅

1. **Type Verification**
   ```sql
   -- Run in Neon Console - must show all ✅ CORRECT
   \i NEON_TYPE_VERIFICATION.sql
   ```
   - consultation_requests.Id = TEXT ✅
   - tokens.Id = TEXT ✅
   - users.Id = INTEGER ✅
   - BreakLogs.Id = INTEGER ✅

2. **Backup Verification**
   - Confirm Neon automatic backups enabled
   - OR take manual backup snapshot
   - Verify backup can be restored

3. **Maintenance Window**
   - Schedule during low-traffic period
   - Notify application users of potential brief disruption
   - Have DevOps on standby for application restart

4. **Review and Approval**
   - DBA reviews `PRODUCTION_READY_NEON_IMMEDIATE_FIX.sql`
   - Backend lead reviews schema changes
   - DevOps approves maintenance window

### RECOMMENDED REQUIREMENTS ⚠️

5. **Staging Environment Testing** (if available)
   - Clone production to staging
   - Run `PRODUCTION_READY_NEON_IMMEDIATE_FIX.sql` in staging
   - Verify post-check passes
   - Test application against staged schema
   - Document any issues

6. **Rollback Plan Ready**
   - Review `NEON_RECOVERY_PLAN.md`
   - Understand rollback procedures
   - Have rollback SQL ready if needed

7. **Monitoring Setup**
   - Application logs accessible
   - Database query logs enabled
   - Error alerting configured
   - Team available for 1 hour post-migration

---

## Known Limitations

### WHAT THE SCRIPT DOES NOT DO

1. ❌ **Does NOT verify historical schema evolution**
   - Cannot confirm production schema matches all previous migrations
   - Only verifies types of referenced primary keys
   - Recommendation: Full schema comparison before migration history baseline

2. ❌ **Does NOT validate application compatibility**
   - Cannot test if application works with new schema
   - Cannot verify ExpertDiscussionExpirationService.cs fix
   - Recommendation: Test in staging, monitor logs post-migration

3. ❌ **Does NOT optimize existing schema**
   - Only adds required objects, doesn't fix existing issues
   - Doesn't add missing indexes on existing tables
   - Doesn't validate existing FK constraints

4. ❌ **Does NOT handle all partial states**
   - If table exists with SOME but not ALL expected columns: Aborts
   - If FK exists with wrong definition: Aborts
   - Recommendation: Clean partial states manually before re-running

5. ❌ **Does NOT modify __EFMigrationsHistory**
   - Migration history remains empty after execution
   - Future EF migrations may still fail
   - Recommendation: Address migration history separately after immediate fix stable

---

## Success Criteria

### Script Execution Success

✅ Transaction commits without errors  
✅ All NOTICE messages show "verified ✓" or "created"  
✅ Final verification shows "FINAL VERIFICATION PASSED ✓"  
✅ CORRECTED_NEON_POST_CHECK.sql shows all checks PASS  
✅ No EXCEPTION or ROLLBACK messages  

### Application Success

✅ Application restarts without errors  
✅ No SQLSTATE 42703 errors in logs  
✅ ExpertDiscussionExpirationService runs successfully  
✅ Consultation requests can be created and viewed  
✅ No foreign key constraint errors  
✅ Stable for 24+ hours  

---

## Risk Assessment

### RISK LEVELS

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| **Type mismatch (INTEGER vs TEXT)** | LOW | CRITICAL | ✅ Safety Check 0 aborts immediately |
| **Partial table state** | LOW | HIGH | ✅ Section 2/3 detect and abort |
| **FK definition mismatch** | LOW | MEDIUM | ✅ Verification checks content not just name |
| **Index name collision** | LOW | LOW | ✅ Script checks existence before creating |
| **Transaction timeout** | LOW | MEDIUM | Execute during maintenance window |
| **Application incompatibility** | MEDIUM | HIGH | Test in staging first |
| **Lock contention** | MEDIUM | LOW | Execute during low-traffic period |
| **Data loss** | VERY LOW | CRITICAL | ✅ Additive only, transactional, backup required |

**Overall Risk Level**: MEDIUM (with mitigations: LOW)

---

## Verification Checklist Before Execution

### Pre-Execution Checklist

- [ ] Read `PRODUCTION_READY_NEON_IMMEDIATE_FIX.sql` completely
- [ ] Read `ASSUMPTIONS_AND_REQUIREMENTS.md` (this file)
- [ ] Executed `NEON_TYPE_VERIFICATION.sql` in production
- [ ] Confirmed: consultation_requests.Id = TEXT ✅
- [ ] Confirmed: tokens.Id = TEXT ✅
- [ ] Confirmed: users.Id = INTEGER ✅
- [ ] Confirmed: BreakLogs.Id = INTEGER ✅
- [ ] Verified backup available and restorable
- [ ] Scheduled maintenance window
- [ ] Notified stakeholders
- [ ] DBA reviewed and approved script
- [ ] Backend lead reviewed schema changes
- [ ] Tested in staging (if available)
- [ ] Recovery plan reviewed (`NEON_RECOVERY_PLAN.md`)
- [ ] Rollback SQL prepared
- [ ] Monitoring and alerting ready
- [ ] Team available for post-migration support

---

## Post-Execution Checklist

### Immediate (Within 5 Minutes)

- [ ] Transaction committed successfully
- [ ] Run `CORRECTED_NEON_POST_CHECK.sql`
- [ ] All post-checks PASS
- [ ] No errors in script output
- [ ] consultation_requests has 5 new columns
- [ ] active_discussion_assignments table exists
- [ ] token_break_adjustments table exists

### Short-Term (Within 1 Hour)

- [ ] Application restarted successfully
- [ ] No errors in application startup logs
- [ ] Can create new consultation requests
- [ ] No SQLSTATE 42703 errors in logs
- [ ] ExpertDiscussionExpirationService runs without errors
- [ ] No foreign key constraint errors

### Long-Term (24 Hours)

- [ ] Application stable - no schema-related errors
- [ ] All expert discussion features working
- [ ] Token break adjustment tracking working
- [ ] No unexpected behavior
- [ ] Ready to plan deferred features (if desired)
- [ ] Ready to plan migration history baseline (if desired)

---

## Questions to Answer Before Execution

### For DBA

1. **Have you verified actual Neon primary key types match assumptions?**
   - YES / NO / PARTIALLY

2. **Have you confirmed backup is available and tested restore?**
   - YES / NO

3. **Is production database idle enough for schema changes?**
   - YES / NO / UNSURE

4. **Do you understand what will abort the transaction?**
   - YES / NO

5. **Are you prepared to execute rollback if needed?**
   - YES / NO

### For Backend Lead

6. **Have you reviewed the five Phase 2 columns being added?**
   - YES / NO

7. **Is application code compatible with new schema immediately?**
   - YES / NO / NEEDS TESTING

8. **Will ExpertDiscussionExpirationService.cs work after migration?**
   - YES / NO / NEEDS TESTING

9. **Are there any application changes needed post-migration?**
   - YES / NO / UNSURE

### For DevOps

10. **Can you restart application servers immediately post-migration?**
    - YES / NO

11. **Are monitoring and logging ready to capture issues?**
    - YES / NO

12. **Is team available for 1-2 hours post-migration support?**
    - YES / NO

---

## Remaining Unknowns (Cannot Verify Without Production Access)

### DATABASE SCHEMA

- ✅ **Can verify**: Primary key types (via NEON_TYPE_VERIFICATION.sql)
- ✅ **Can verify**: Table existence
- ❓ **Cannot verify**: Exact column counts in existing tables
- ❓ **Cannot verify**: Existing constraint names (might conflict)
- ❓ **Cannot verify**: Existing index names (might conflict)
- ❓ **Cannot verify**: Manual schema modifications

### APPLICATION STATE

- ❓ **Cannot verify**: Application is actually using these tables
- ❓ **Cannot verify**: ExpertDiscussionExpirationService deployment status
- ❓ **Cannot verify**: Code version deployed to production
- ❓ **Cannot verify**: Which features are actively used

### DATA STATE

- ❓ **Cannot verify**: consultation_requests row count
- ❓ **Cannot verify**: Data patterns in Id columns
- ❓ **Cannot verify**: Referential integrity of existing data
- ❓ **Cannot verify**: Active connections to database

---

## Final Recommendations

### BEFORE EXECUTION

1. ✅ **MUST DO**: Run `NEON_TYPE_VERIFICATION.sql` - confirm all types CORRECT
2. ✅ **MUST DO**: Verify backup available
3. ✅ **MUST DO**: Schedule maintenance window
4. ⚠️ **SHOULD DO**: Test in staging environment
5. ⚠️ **SHOULD DO**: Review recovery procedures

### DURING EXECUTION

1. ✅ **Watch for**: "PRIMARY KEY TYPE VERIFICATION PASSED"
2. ✅ **Watch for**: Multiple "verified ✓" messages
3. ✅ **Watch for**: "FINAL VERIFICATION PASSED ✓"
4. ✅ **Watch for**: "COMMIT" (not "ROLLBACK")
5. 🛑 **Stop if**: Any EXCEPTION message appears

### AFTER EXECUTION

1. ✅ **Immediately**: Run `CORRECTED_NEON_POST_CHECK.sql`
2. ✅ **Immediately**: Restart application servers
3. ✅ **Monitor**: Application logs for 1 hour minimum
4. ✅ **Test**: ExpertDiscussionExpirationService functionality
5. ✅ **Wait**: 24 hours before deferred features or migration history baseline

---

**Document Version**: 1.0  
**Last Updated**: 2024-12-02  
**Author**: Migration Safety Review  
**Status**: Ready for DBA Review

**⚠️ DISCLAIMER**: This script has NOT been tested against actual Neon production. All assumptions must be verified before execution.
