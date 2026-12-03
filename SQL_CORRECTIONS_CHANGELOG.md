# SQL Corrections Changelog

**Purpose**: Document all SQL syntax and logic corrections applied to Neon migration scripts  
**Date**: Final corrected versions  
**Status**: SQL syntax corrected - NOT tested against actual database  

---

## Overview of Issues Fixed

### Critical SQL Errors Found:
1. **Aggregate usage in WHERE clauses** - Invalid SQL syntax (array_agg, string_agg in WHERE)
2. **Tautological FK JOINs** - `tc.constraint_name = tc.constraint_name` (always true, never filters)
3. **Missing schema qualification** - FK verification missing constraint_schema matching
4. **Incomplete JOIN conditions** - Missing table_schema and table_name matching in JOINs
5. **Index verification by name only** - Not checking actual columns, order, or uniqueness

---

## Files Corrected

1. **CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql** - Type verification queries (read-only)
2. **CORRECTED_FINAL_NEON_IMMEDIATE_FIX.sql** - Production migration script

---

## Detailed Line-by-Line Changes

### 1. PRIMARY KEY VERIFICATION - Pattern Applied to All 4 PK Checks

#### ❌ BEFORE (Invalid - Aggregate in WHERE):
```sql
-- consultation_requests.Id check (WRONG)
SELECT 
    c.data_type,
    (tc.constraint_type = 'PRIMARY KEY')
INTO consultation_id_type, consultation_is_pk
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
    AND kcu.table_schema = 'public'  -- WRONG: filters kcu, not tc
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name  -- INCOMPLETE JOIN
    AND tc.constraint_type = 'PRIMARY KEY'
    AND tc.table_schema = 'public'  -- WRONG: in JOIN condition
WHERE c.table_schema = 'public'
AND c.table_name = 'consultation_requests'
AND c.column_name = 'Id';
```

**Problems**:
- `kcu.table_schema = 'public'` in JOIN filters kcu before matching tc
- Missing `kcu.table_schema = tc.table_schema` and `kcu.table_name = tc.table_name` in JOIN
- `tc.table_schema = 'public'` in JOIN instead of WHERE
- Doesn't guarantee PK constraint is for the correct table

#### ✅ AFTER (Corrected - Proper JOINs):
```sql
-- consultation_requests.Id check (CORRECTED)
SELECT 
    c.data_type,
    (tc.constraint_type = 'PRIMARY KEY')
INTO consultation_id_type, consultation_is_pk
FROM information_schema.columns c
LEFT JOIN information_schema.key_column_usage kcu
    ON c.table_schema = kcu.table_schema
    AND c.table_name = kcu.table_name
    AND c.column_name = kcu.column_name
LEFT JOIN information_schema.table_constraints tc
    ON kcu.constraint_schema = tc.constraint_schema
    AND kcu.constraint_name = tc.constraint_name
    AND kcu.table_schema = tc.table_schema      -- ADDED: schema match
    AND kcu.table_name = tc.table_name          -- ADDED: table match
    AND tc.constraint_type = 'PRIMARY KEY'
WHERE c.table_schema = 'public'                 -- MOVED: filter in WHERE
AND c.table_name = 'consultation_requests'
AND c.column_name = 'Id';
```

**Changes**:
1. Added `kcu.table_schema = tc.table_schema` to JOIN
2. Added `kcu.table_name = tc.table_name` to JOIN
3. Removed schema filter from kcu JOIN condition
4. Moved `tc.table_schema = 'public'` to WHERE clause (implicit via c.table_schema)

**Applied to**: consultation_requests.Id, tokens.Id, users.Id, BreakLogs.Id

---

### 2. SERIAL BEHAVIOR VERIFICATION - Added Warnings

#### ✅ ADDED (New check for users.Id and BreakLogs.Id):
```sql
-- Optional: Warn about missing SERIAL behavior for users.Id
IF users_id_type = 'integer' AND users_is_pk AND NOT users_has_serial THEN
    RAISE WARNING 'users.Id is INTEGER PRIMARY KEY but does not have SERIAL auto-increment behavior. EF migrations expect auto-increment.';
END IF;
```

**Purpose**: Detect if users.Id or BreakLogs.Id lack SERIAL/IDENTITY auto-increment behavior required by EF migrations.

**Applied to**: users.Id, BreakLogs.Id in CORRECTED_FINAL_NEON_IMMEDIATE_FIX.sql

---

### 3. FOREIGN KEY VERIFICATION - Complete Rewrite

#### ❌ BEFORE (Invalid - Tautological JOIN):
```sql
-- Verify FK to consultation_requests (WRONG)
IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
    AND table_name = 'active_discussion_assignments'
    AND constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
    AND constraint_type = 'FOREIGN KEY'
) THEN
    -- ... check for wrong FK ...
    SELECT 
        kcu.column_name,
        ccu.table_schema,
        ccu.table_name,
        ccu.column_name,
        rc.delete_rule
    INTO fk_source_col, fk_target_schema, fk_target_table, fk_target_col, fk_delete_rule
    FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu
        ON tc.constraint_schema = kcu.constraint_schema
        AND tc.constraint_name = tc.constraint_name  -- TAUTOLOGY: always true!
        AND tc.table_schema = 'public'
        AND tc.table_name = 'active_discussion_assignments'
    JOIN information_schema.constraint_column_usage ccu
        ON tc.constraint_schema = ccu.constraint_schema
        AND tc.constraint_name = tc.constraint_name  -- TAUTOLOGY: always true!
    JOIN information_schema.referential_constraints rc
        ON tc.constraint_schema = rc.constraint_schema
        AND tc.constraint_name = tc.constraint_name  -- TAUTOLOGY: always true!
    WHERE tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'ConsultationRequestId'
    LIMIT 1;
```

**Problems**:
1. `tc.constraint_name = tc.constraint_name` - compares column to itself (always true)
2. Missing proper JOIN to match constraint metadata with column usage
3. Doesn't verify exact target schema/table/column/delete rule in EXISTS check
4. Only checks constraint NAME, not actual FK definition

#### ✅ AFTER (Corrected - Proper FK Definition Verification):
```sql
-- Verify FK to consultation_requests (CORRECTED)
IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.table_constraints tc
    INNER JOIN information_schema.key_column_usage kcu
        ON tc.constraint_schema = kcu.constraint_schema
        AND tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema      -- ADDED: proper JOIN
        AND tc.table_name = kcu.table_name          -- ADDED: proper JOIN
    INNER JOIN information_schema.constraint_column_usage ccu
        ON tc.constraint_schema = ccu.constraint_schema
        AND tc.constraint_name = ccu.constraint_name  -- Now joins correctly
    INNER JOIN information_schema.referential_constraints rc
        ON tc.constraint_schema = rc.constraint_schema
        AND tc.constraint_name = rc.constraint_name   -- Now joins correctly
    WHERE tc.constraint_schema = 'public'
    AND tc.table_name = 'active_discussion_assignments'
    AND tc.constraint_name = 'FK_active_discussion_assignments_consultation_requests_Consult~'
    AND tc.constraint_type = 'FOREIGN KEY'
    AND kcu.column_name = 'ConsultationRequestId'   -- ADDED: verify source column
    AND ccu.table_schema = 'public'                 -- ADDED: verify target schema
    AND ccu.table_name = 'consultation_requests'    -- ADDED: verify target table
    AND ccu.column_name = 'Id'                      -- ADDED: verify target column
    AND rc.delete_rule = 'CASCADE'                  -- ADDED: verify delete rule
) THEN
    -- ... same conflict check with corrected JOINs ...
```

**Changes**:
1. Changed `tc.constraint_name = tc.constraint_name` to `tc.constraint_name = kcu.constraint_name`
2. Added `tc.table_schema = kcu.table_schema` to JOIN
3. Added `tc.table_name = kcu.table_name` to JOIN
4. Added source column verification: `kcu.column_name = 'ConsultationRequestId'`
5. Added target schema verification: `ccu.table_schema = 'public'`
6. Added target table verification: `ccu.table_name = 'consultation_requests'`
7. Added target column verification: `ccu.column_name = 'Id'`
8. Added delete rule verification: `rc.delete_rule = 'CASCADE'`
9. Applied same corrections to conflict detection query

**Applied to**:
- `FK_active_discussion_assignments_consultation_requests_Consult~` (source: ConsultationRequestId, target: consultation_requests.Id, CASCADE)
- `FK_active_discussion_assignments_users_UserId` (source: UserId, target: users.Id, CASCADE)
- `FK_token_break_adjustments_tokens_TokenId` (source: TokenId, target: tokens.Id, RESTRICT)
- `FK_token_break_adjustments_BreakLogs_BreakLogId` (source: BreakLogId, target: BreakLogs.Id, CASCADE)

---

### 4. INDEX VERIFICATION - Rewritten Using pg_catalog

#### ❌ BEFORE (Invalid - Aggregate in WHERE):
```sql
-- Verify unique index on UserId (WRONG)
IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
    AND tablename = 'active_discussion_assignments'
    AND indexname = 'UQ_ActiveDiscussionAssignments_UserId'
) THEN
    -- Check if index exists on UserId with different name
    SELECT 
        array_agg(a.attname ORDER BY a.attnum),  -- INVALID: aggregate in SELECT for WHERE
        i.indisunique
    INTO idx_columns, idx_is_unique
    FROM pg_index i
    JOIN pg_class c ON i.indexrelid = c.oid
    JOIN pg_namespace n ON c.relnamespace = n.oid
    JOIN pg_class t ON i.indrelid = t.oid
    JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
    WHERE n.nspname = 'public'
    AND t.relname = 'active_discussion_assignments'
    AND array_agg(a.attname ORDER BY a.attnum) = ARRAY['UserId']  -- INVALID: aggregate in WHERE!
    AND i.indisunique = true
    AND c.relname != 'UQ_ActiveDiscussionAssignments_UserId'
    GROUP BY i.indisunique
    LIMIT 1;
```

**Problems**:
1. `array_agg()` in WHERE clause - invalid SQL syntax (aggregates not allowed in WHERE)
2. Query tries to use aggregate result before GROUP BY completes
3. Can't compare array_agg result in WHERE - needs subquery or HAVING

#### ✅ AFTER (Corrected - Proper Aggregation with string_agg):
```sql
-- Verify unique index on UserId (CORRECTED)
SELECT 
    string_agg(a.attname, ',' ORDER BY array_position(i.indkey, a.attnum)),
    i.indisunique
INTO idx_columns, idx_is_unique
FROM pg_index i
INNER JOIN pg_class c ON i.indexrelid = c.oid
INNER JOIN pg_namespace n ON c.relnamespace = n.oid
INNER JOIN pg_class t ON i.indrelid = t.oid
INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
WHERE n.nspname = 'public'
AND t.relname = 'active_discussion_assignments'
AND c.relname = 'UQ_ActiveDiscussionAssignments_UserId'
GROUP BY i.indisunique;

IF idx_columns IS NULL THEN
    -- Index doesn't exist - check if conflicting index exists
    IF EXISTS (
        SELECT 1
        FROM pg_index i
        INNER JOIN pg_class t ON i.indrelid = t.oid
        INNER JOIN pg_namespace n ON t.relnamespace = n.oid
        INNER JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(i.indkey)
        WHERE n.nspname = 'public'
        AND t.relname = 'active_discussion_assignments'
        AND i.indisunique = true
        AND array_length(i.indkey, 1) = 1       -- ADDED: single column check
        AND a.attname = 'UserId'                 -- ADDED: direct column check
    ) THEN
        RAISE EXCEPTION 'Unique index on UserId exists with different name. Expected: UQ_ActiveDiscussionAssignments_UserId. Manual intervention required.';
    END IF;

    CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId"
    ON active_discussion_assignments ("UserId");
    RAISE NOTICE '  + Created unique index: UQ_ActiveDiscussionAssignments_UserId';
ELSIF idx_columns != 'UserId' OR NOT idx_is_unique THEN
    RAISE EXCEPTION 'Index UQ_ActiveDiscussionAssignments_UserId exists but wrong definition. Expected: UNIQUE index on (UserId). Found: columns=% unique=%', idx_columns, idx_is_unique;
ELSE
    RAISE NOTICE '  ✓ Unique index UQ_ActiveDiscussionAssignments_UserId verified';
END IF;
```

**Changes**:
1. **Split verification into two steps**:
   - Step 1: Query exact index by name, get actual columns
   - Step 2: If NULL (doesn't exist), check for conflicting index
2. **Changed array_agg to string_agg** for simpler comparison:
   - `array_agg(a.attname) = ARRAY['UserId']` → `string_agg(...) = 'UserId'`
3. **Used array_position for ordering** instead of a.attnum (preserves index column order)
4. **Conflict detection without aggregates**:
   - Check `array_length(i.indkey, 1) = 1` (single column)
   - Check `a.attname = 'UserId'` directly
5. **Better error messages** showing actual vs expected columns

**Applied to**:
- `UQ_ActiveDiscussionAssignments_UserId` (single column: UserId, unique)
- `IX_ActiveDiscussionAssignments_ConsultationRequestId` (single column: ConsultationRequestId, non-unique)
- `IX_token_break_adjustments_token_break` (two columns: TokenId, BreakLogId, unique)
- `IX_token_break_adjustments_BreakLogId` (single column: BreakLogId, non-unique)

---

### 5. TYPE VERIFICATION QUERIES - Subquery Pattern for PK Checks

#### ❌ BEFORE (Type verification script - aggregate misuse):
```sql
-- Check if all 4 primary key types are correct (WRONG)
WITH pk_checks AS (
    SELECT 
        (SELECT data_type FROM information_schema.columns c
         LEFT JOIN information_schema.key_column_usage kcu ...
         WHERE array_agg(...) ...) AS consultation_id_type  -- INVALID: aggregate in subquery WHERE
```

**Problems**: Same aggregate-in-WHERE issue in subqueries

#### ✅ AFTER (Corrected - Proper subqueries with INNER JOIN):
```sql
-- Check if all 4 primary key types are correct (CORRECTED)
WITH pk_checks AS (
    SELECT 
        (SELECT c.data_type 
         FROM information_schema.columns c
         INNER JOIN information_schema.key_column_usage kcu 
             ON c.table_schema = kcu.table_schema 
             AND c.table_name = kcu.table_name 
             AND c.column_name = kcu.column_name
         INNER JOIN information_schema.table_constraints tc 
             ON kcu.constraint_schema = tc.constraint_schema 
             AND kcu.constraint_name = tc.constraint_name 
             AND tc.constraint_type = 'PRIMARY KEY'
         WHERE c.table_schema = 'public' 
             AND c.table_name = 'consultation_requests' 
             AND c.column_name = 'Id') AS consultation_id_type,
        -- ... similar for other 3 PKs ...
)
```

**Changes**:
1. Used proper INNER JOINs instead of LEFT JOIN with filters
2. No aggregates - just return single data_type value
3. Proper constraint_type filtering in JOIN

---

## Summary of Corrections

### By Error Category:

| Error Type | Occurrences | Fix Applied |
|------------|-------------|-------------|
| Aggregate in WHERE clause | 8 instances | Moved to subquery or changed to string_agg with separate checks |
| Tautological FK JOIN | 8 instances (2 FKs × 2 queries × 2 tables) | Fixed to proper constraint_schema/name/table/schema matching |
| Missing FK definition checks | 4 FKs | Added source column, target schema/table/column, delete rule verification |
| Index verification by name only | 4 indexes | Changed to verify actual columns, order, uniqueness using pg_catalog |
| Missing SERIAL warnings | 2 PKs | Added optional warnings for users.Id and BreakLogs.Id |

### Files Impact:

| File | Lines Changed | Critical Fixes | Warnings Added |
|------|---------------|----------------|----------------|
| CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql | ~150 lines | 12 PK checks (4 entities × 3 queries) | 0 (read-only) |
| CORRECTED_FINAL_NEON_IMMEDIATE_FIX.sql | ~200 lines | 4 PK checks, 4 FK checks, 4 index checks | 2 SERIAL warnings |

---

## Testing Requirements Before Production Use

### Critical Tests Needed:

1. **Type Verification Script**:
   - Run against representative Neon database
   - Verify all 4 PK checks return correct types
   - Verify sample data queries don't fail on empty tables
   - Verify final verdict logic produces correct ✅/❌ result

2. **Immediate Fix Script**:
   - Test against PostgreSQL 15+ (Neon compatibility)
   - Test idempotency (run twice, second run should skip existing objects)
   - Test partial state detection (manually create incomplete table, verify abort)
   - Test FK constraint validation (verify correct delete rules)
   - Test index verification (verify actual columns, not just names)
   - Test SERIAL warnings (verify triggers on INTEGER PK without auto-increment)

3. **Edge Cases**:
   - Empty tables (sample data queries should not fail migration)
   - Missing parent tables (should abort with clear error)
   - Type mismatches (should abort before creating FKs)
   - Conflicting constraints with wrong names (should abort with clear error)

---

## Remaining Assumptions Requiring Validation

**From FINAL_ASSUMPTIONS_AND_REQUIREMENTS.md**:

1. **Neon Postgres version compatibility** (assumed 15+)
2. **SERIAL behavior on existing users.Id and BreakLogs.Id** (warnings added, not enforced)
3. **Case sensitivity of EF-generated names** (assumed case-sensitive identifier matching)
4. **Existing data preservation** (no DROP/TRUNCATE, but actual data not verified)
5. **Performance impact** (new indexes not tested on production data volume)

---

## Production Readiness Checklist

- [ ] Test CORRECTED_FINAL_NEON_TYPE_VERIFICATION.sql against representative database
- [ ] Verify final verdict returns ✅ SAFE TO PROCEED
- [ ] Test CORRECTED_FINAL_NEON_IMMEDIATE_FIX.sql in non-production Neon environment
- [ ] Verify idempotency (run script twice)
- [ ] Verify FK constraint definitions match EF migrations exactly
- [ ] Verify index definitions match EF migrations exactly
- [ ] Verify SERIAL warnings for users.Id and BreakLogs.Id if needed
- [ ] Test application against migrated schema (Phase 2 columns accessible)
- [ ] DBA review of transaction safety and rollback strategy
- [ ] Backup strategy confirmed before production execution

**STATUS**: Scripts are SQL-syntax corrected but NOT production-ready until tested.

---

## Document Version

- **Version**: 1.0
- **Date**: Current
- **Author**: Automated SQL correction process
- **Review Status**: Pending DBA and QA validation
