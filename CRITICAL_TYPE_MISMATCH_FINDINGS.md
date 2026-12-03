# CRITICAL TYPE MISMATCH FINDINGS

## Executive Summary

**CRITICAL ERRORS FOUND IN ORIGINAL MIGRATION SCRIPTS** - The original `NEON_IMMEDIATE_FIX.sql` and `NEON_DEFERRED_FEATURES.sql` contain type mismatches that would cause foreign key constraint failures.

**Status**: 🚨 **DO NOT EXECUTE ORIGINAL SCRIPTS** - Use corrected versions only

---

## Critical Type Mismatches Discovered

### 1. ❌ ConsultationRequest.Id is TEXT, not INTEGER

**Entity Definition**:
```csharp
public class ConsultationRequest
{
    public string Id { get; set; } = string.Empty; // e.g. req-001
    // ...
}
```

**EF Migration**:
```csharp
// 20261201132227_AddExpertDiscussionPhase2.cs
ConsultationRequestId = table.Column<string>(type: "text", nullable: false)
```

**Model Snapshot**:
```csharp
b.Property<string>("Id").HasColumnType("text");
b.Property<string>("ConsultationRequestId").IsRequired().HasColumnType("text");
```

**Original Script Error** (NEON_IMMEDIATE_FIX.sql line ~108):
```sql
-- ❌ WRONG - Creates INTEGER column
"ConsultationRequestId" INTEGER NOT NULL,

-- ❌ WRONG - References TEXT column with INTEGER FK
FOREIGN KEY ("ConsultationRequestId")
REFERENCES consultation_requests("Id")
```

**Actual Production Type**: `consultation_requests.Id` is **TEXT** (string IDs like "req-001")

**Impact**: Foreign key constraint would fail with type mismatch error

---

### 2. ❌ Token.Id is TEXT, not INTEGER

**Entity Definition**:
```csharp
public class Token
{
    public string Id { get; set; } = string.Empty;
    // ...
}
```

**EF Migration**:
```csharp
// 20261130161340_AddTokenBreakAdjustments.cs
TokenId = table.Column<string>(type: "text", nullable: false)
```

**Original Script Error** (NEON_IMMEDIATE_FIX.sql line ~217):
```sql
-- ❌ WRONG - Creates INTEGER column
"TokenId" INTEGER NOT NULL,

-- ❌ WRONG - References TEXT column with INTEGER FK
FOREIGN KEY ("TokenId")
REFERENCES tokens("Id")
```

**Actual Production Type**: `tokens.Id` is **TEXT** (string IDs)

**Impact**: Foreign key constraint would fail with type mismatch error

---

### 3. ❌ Machine.Id is TEXT (VARCHAR(50)), not INTEGER

**Entity Definition**:
```csharp
public class Machine
{
    public string Id { get; set; } = string.Empty; // e.g. mach-usg01
    // ...
}
```

**DbContext Configuration**:
```csharp
entity.Property(e => e.Id).HasMaxLength(50);
```

**EF Migration**:
```csharp
// 20261202140654_AddMachineStaffAssignments.cs
MachineId = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false)
```

**Original Script Error** (NEON_DEFERRED_FEATURES.sql):
```sql
-- ❌ WRONG - Would fail if Machine.Id is TEXT
-- Script doesn't specify VARCHAR(50)
```

**Actual Production Type**: `machines.Id` is **VARCHAR(50)** (string IDs like "mach-usg01")

---

### 4. ✅ User.Id is INTEGER (Correct)

**Entity Definition**:
```csharp
public class User
{
    public int Id { get; set; }
    // ...
}
```

**Production Type**: `users.Id` is **INTEGER** ✅

---

### 5. ✅ BreakLog.Id is INTEGER (Correct)

**Entity Definition**:
```csharp
public class BreakLog
{
    public int Id { get; set; }
    // ...
}
```

**Production Type**: `BreakLogs.Id` is **INTEGER** ✅

---

## Constraint Name Issues

### 6. ⚠️ Truncated Constraint Name with "~" Suffix

**EF Migration** (20261201132227_AddExpertDiscussionPhase2.cs):
```csharp
table.ForeignKey(
    name: "FK_active_discussion_assignments_consultation_requests_Consult~",
    column: x => x.ConsultationRequestId,
    principalTable: "consultation_requests",
    principalColumn: "Id",
    onDelete: ReferentialAction.Cascade);
```

**Analysis**: 
- PostgreSQL identifier max length: 63 characters
- Full name would be: `FK_active_discussion_assignments_consultation_requests_ConsultationRequestId` (83 chars)
- EF Core automatically truncates to 63 chars and adds `~` suffix
- This is **CORRECT behavior** per EF Core conventions

**Original Script**: Used full name without truncation (would work but not match EF)

---

## Additional Issues Found

### 7. ⚠️ MachineStaffAssignment Has Additional Columns

**EF Migration shows**:
```csharp
CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
```

**Original Script Missing**: `CreatedAt` and `UpdatedAt` columns

---

### 8. ⚠️ MachineStaffAssignment.AssignedBy Type Mismatch

**EF Migration**:
```csharp
AssignedBy = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: true)
```

**DbContext Configuration**:
```csharp
entity.Property(e => e.AssignedBy).HasMaxLength(255);
```

**Original Script**: Used TEXT instead of VARCHAR(255)

---

## Index Name Corrections

### 9. ✅ Index Names Match EF Exactly

**Active Discussion Assignments**:
- ✅ `IX_ActiveDiscussionAssignments_ConsultationRequestId` (matches EF)
- ✅ `UQ_ActiveDiscussionAssignments_UserId` (matches EF)

**Token Break Adjustments**:
- ✅ `IX_token_break_adjustments_token_break` (matches EF)
- ✅ `IX_token_break_adjustments_BreakLogId` (matches EF)

**Machine Staff Assignments**:
- ✅ `UQ_MachineStaffAssignments_Machine_Role` (matches EF)
- ✅ `IX_MachineStaffAssignments_MachineId` (matches EF)
- ✅ `IX_MachineStaffAssignments_UserId` (matches EF)
- ✅ `IX_MachineStaffAssignments_Role` (matches EF)

---

## PasswordResetToken Issues

### 10. ⚠️ PasswordResetToken Schema Mismatch

**DbContext Configuration** shows:
```csharp
entity.Property(e => e.TokenHash).IsRequired().HasMaxLength(256);
entity.HasIndex(e => e.TokenHash);
entity.HasIndex(e => new { e.UserId, e.ExpiresAt });
```

**Entity Definition** shows:
```csharp
// Not visible in provided files, but DbContext references TokenHash property
```

**Original Script Used**:
```sql
"Token" TEXT NOT NULL  -- ❌ WRONG property name
```

**Should Be**:
```sql
"TokenHash" VARCHAR(256) NOT NULL  -- ✅ Correct per DbContext
```

**Missing Indexes**:
- `IX_PasswordResetTokens_TokenHash`
- `IX_PasswordResetTokens_UserId_ExpiresAt` (composite)

---

## Summary Table

| Object | Column | Original Script | Actual Type | Status |
|--------|--------|-----------------|-------------|--------|
| active_discussion_assignments | ConsultationRequestId | INTEGER | TEXT | ❌ CRITICAL |
| token_break_adjustments | TokenId | INTEGER | TEXT | ❌ CRITICAL |
| machine_staff_assignments | MachineId | TEXT | VARCHAR(50) | ⚠️ MINOR |
| machine_staff_assignments | AssignedBy | TEXT | VARCHAR(255) | ⚠️ MINOR |
| machine_staff_assignments | CreatedAt | MISSING | TIMESTAMPTZ | ⚠️ MISSING |
| machine_staff_assignments | UpdatedAt | MISSING | TIMESTAMPTZ | ⚠️ MISSING |
| PasswordResetTokens | Token | TEXT | N/A | ❌ WRONG NAME |
| PasswordResetTokens | TokenHash | MISSING | VARCHAR(256) | ❌ MISSING |
| PasswordResetTokens | Indexes | 2 created | 2 missing | ⚠️ INCOMPLETE |

---

## Migration History Baseline Issue

### 11. 🚨 CRITICAL: Cannot Blindly Insert Historical Migrations

**Problem**: Original plan proposes inserting 12 historical migration records:
```sql
INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
VALUES
    ('20241112051940_AddSpecialities', '8.0.0'),
    ('20241112154324_CreateTables', '8.0.0'),
    -- ... 10 more
```

**Why This Is Dangerous**:
1. **No verification** that existing schema matches those migrations
2. **Column types may differ** (we just found 2 critical type mismatches)
3. **Constraint names may differ** (manual SQL vs EF-generated)
4. **Indexes may be missing** or have different names
5. **Default values may differ**
6. **Check constraints** may be present/absent

**Example Risk**:
- If `20241112154324_CreateTables` created `consultation_requests.Id` as INTEGER
- But production has TEXT
- Inserting that migration ID claims INTEGER schema was applied
- Future migrations expecting INTEGER will fail or corrupt data

**Safe Alternative**: Schema comparison required before any baseline

---

## Pre-Check SQL Compatibility Issue

### 12. ⚠️ NEON_PRE_CHECK.sql Uses psql-Only Commands

**Problem Lines**:
```sql
\echo '============================================================================'
\echo 'NEON PRODUCTION PRE-MIGRATION CHECK'
-- ...
```

**Issue**: `\echo` is a psql meta-command, not standard SQL

**Neon SQL Editor**: Does not support psql meta-commands

**Impact**: Script will fail in Neon Console SQL Editor

**Fix Required**: Use standard SQL `SELECT` statements for output

---

## Verification Requirements

Before ANY migration can be safely applied:

### Required Verifications

1. ✅ **Verify consultation_requests.Id type**:
   ```sql
   SELECT data_type 
   FROM information_schema.columns 
   WHERE table_name = 'consultation_requests' AND column_name = 'Id';
   -- Expected: 'text'
   ```

2. ✅ **Verify tokens.Id type**:
   ```sql
   SELECT data_type 
   FROM information_schema.columns 
   WHERE table_name = 'tokens' AND column_name = 'Id';
   -- Expected: 'text'
   ```

3. ✅ **Verify machines.Id type**:
   ```sql
   SELECT data_type, character_maximum_length
   FROM information_schema.columns 
   WHERE table_name = 'machines' AND column_name = 'Id';
   -- Expected: 'character varying', 50
   ```

4. ✅ **Verify users.Id type**:
   ```sql
   SELECT data_type 
   FROM information_schema.columns 
   WHERE table_name = 'users' AND column_name = 'Id';
   -- Expected: 'integer'
   ```

5. ✅ **Verify BreakLogs.Id type**:
   ```sql
   SELECT data_type 
   FROM information_schema.columns 
   WHERE table_name = 'BreakLogs' AND column_name = 'Id';
   -- Expected: 'integer'
   ```

---

## Impact Assessment

### If Original Scripts Were Executed

**NEON_IMMEDIATE_FIX.sql**:
1. ❌ `active_discussion_assignments` table creation would **FAIL**
   - Error: `foreign key constraint "FK_..." references column of incompatible type`
   - Reason: INTEGER FK → TEXT PK

2. ❌ `token_break_adjustments` table creation would **FAIL**
   - Error: `foreign key constraint "FK_..." references column of incompatible type`
   - Reason: INTEGER FK → TEXT PK

3. ✅ `consultation_requests` column additions would **SUCCEED**
   - No type issues, all nullable columns

**Result**: Transaction would **ROLLBACK** (good - transactional safety worked)

**NEON_DEFERRED_FEATURES.sql**:
1. ⚠️ `machine_staff_assignments` might succeed but with wrong VARCHAR length
2. ❌ Missing `CreatedAt`/`UpdatedAt` columns - schema mismatch with EF
3. ❌ `PasswordResetTokens` wrong column name and missing indexes

---

## Corrective Actions Required

### Immediate Actions

1. ✅ **Create NEON_TYPE_VERIFICATION.sql**
   - Verify all primary key types in production
   - Standard SQL compatible with Neon Console

2. ✅ **Create CORRECTED_NEON_IMMEDIATE_FIX.sql**
   - Use TEXT for ConsultationRequestId
   - Use TEXT for TokenId
   - Use exact EF constraint names (with ~ truncation)

3. ✅ **Create CORRECTED_NEON_DEFERRED_FEATURES.sql**
   - Use VARCHAR(50) for MachineId
   - Use VARCHAR(255) for AssignedBy
   - Add CreatedAt and UpdatedAt columns
   - Fix PasswordResetTokens schema to match DbContext

4. ✅ **Create CORRECTED_NEON_PRE_CHECK.sql**
   - Remove psql-only \echo commands
   - Use SELECT statements for output

5. ✅ **Create CORRECTED_NEON_POST_CHECK.sql**
   - Remove psql-only \echo commands
   - Add type verification checks

6. ✅ **Revise MIGRATION_HISTORY_BASELINE_PLAN.md**
   - Add schema comparison requirements
   - Warn against blind insertion
   - Provide verification queries

---

## Root Cause Analysis

**Why This Happened**:

1. **Assumption Error**: Assumed all entity IDs were INTEGER
2. **Insufficient Investigation**: Didn't check actual entity property types
3. **No Cross-Reference**: Didn't compare against EF migration files
4. **No Type Verification**: Didn't query production schema for actual types

**Lessons Learned**:
- ✅ Always read entity definitions before writing SQL
- ✅ Always cross-reference EF migration files for exact SQL
- ✅ Always verify production schema types before foreign keys
- ✅ Test scripts against EF-generated SQL, not assumptions

---

## Next Steps

1. **Review this document** with DBA and development team
2. **Execute NEON_TYPE_VERIFICATION.sql** to confirm production types
3. **Use CORRECTED scripts only** - Original scripts must NOT be used
4. **Follow revised baseline plan** with schema verification
5. **Test corrected scripts** in staging environment if available

---

**Document Status**: ✅ Complete  
**Severity**: 🚨 CRITICAL - Original scripts would fail  
**Corrected Scripts**: Ready for review  
**Production Impact**: PREVENTED (not executed yet)  

---

**Created**: 2024-12-02  
**Author**: Migration Correction Review  
**Files Affected**: 7 (all migration scripts and plans)
