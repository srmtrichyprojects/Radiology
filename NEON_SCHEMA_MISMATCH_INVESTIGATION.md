# Neon Production Schema Mismatch - Complete Investigation Report

## Executive Summary

**Production Environment:**
- Database: Neon PostgreSQL (`neondb`, schema: `public`)
- Application: Radiology Management System on Render
- Status: 0 EF Core migrations recorded in `__EFMigrationsHistory`
- Existing: 18 tables with production data

**Root Issue:**
The Neon database was created manually or seeded without EF Core migrations, so it lacks new features added via migrations. The backend expects tables and columns that don't exist.

**Missing Components:**
1. 1 complete table: `PasswordResetTokens`
2. 2 feature tables: `token_break_adjustments`, `active_discussion_assignments`
3. 1 junction table: `machine_staff_assignments`
4. 5 columns in `consultation_requests` (Phase 2 expert discussions)

**Impact:**
- Background service crashes every 1 minute (ExpertDiscussionExpirationService)
- Password reset feature non-functional
- Bio break adjustments fail (500 errors)
- Expert discussion Phase 2 features unavailable
- Machine staff 5-role assignments unavailable

---

## 1. EF Core Entity Analysis

### 1.1 All Entities in Current Model

**Total Entities:** 20

| Entity | Table Name | Primary Key | Notes |
|--------|------------|-------------|-------|
| User | users | Id (int) | ✅ Exists in Neon |
| RefreshToken | RefreshTokens | Id (int) | ✅ Exists in Neon |
| PasswordResetToken | PasswordResetTokens | Id (int) | ❌ **MISSING in Neon** |
| LoginLog | LoginLogs | Id (int) | ✅ Exists in Neon |
| AuditLog | AuditLogs | Id (int) | ✅ Exists in Neon |
| Patient | patients | Id (int) | ✅ Exists in Neon |
| Modality | modalities | Id (string) | ✅ Exists in Neon |
| ScanProtocol | scan_protocols | Id (string) | ✅ Exists in Neon |
| Room | rooms | Id (string) | ✅ Exists in Neon |
| Machine | machines | Id (string) | ✅ Exists in Neon |
| MachineLockRequest | machine_lock_requests | RequestId (string) | ✅ Exists in Neon |
| Token | tokens | Id (string) | ✅ Exists in Neon |
| QueueHistory | QueueHistories | Id (int) | ✅ Exists in Neon |
| PriorityChange | PriorityChanges | Id (int) | ✅ Exists in Neon |
| WorkLog | WorkLogs | Id (int) | ✅ Exists in Neon |
| BreakLog | BreakLogs | Id (int) | ✅ Exists in Neon |
| ConsultationRequest | consultation_requests | Id (string) | ⚠️ **Missing 5 columns** |
| Notification | notifications | Id (string) | ✅ Exists in Neon |
| TokenBreakAdjustment | token_break_adjustments | Id (int) | ❌ **MISSING in Neon** |
| ActiveDiscussionAssignment | active_discussion_assignments | Id (int) | ❌ **MISSING in Neon** |
| MachineStaffAssignment | machine_staff_assignments | Id (int) | ❌ **MISSING in Neon** |

---

## 2. Missing Table #1: PasswordResetTokens

### Purpose
Secure password reset functionality via email tokens.

### Entity Definition
**File:** `backend/Radiology.Domain/Entities/PasswordResetToken.cs`

```csharp
public class PasswordResetToken
{
    public int Id { get; set; }
    public int UserId { get; set; }              // FK to users
    public string TokenHash { get; set; }         // SHA256 hash (never plaintext)
    public DateTime ExpiresAt { get; set; }       // Typically 15-30 minutes
    public bool IsUsed { get; set; } = false;
    public DateTime CreatedAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public User User { get; set; } = null!;
}
```

### DbContext Configuration
**File:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` lines 60-72

```csharp
modelBuilder.Entity<PasswordResetToken>(entity =>
{
    entity.ToTable("PasswordResetTokens");
    entity.HasKey(e => e.Id);
    entity.Property(e => e.TokenHash).IsRequired().HasMaxLength(256);
    entity.HasOne(e => e.User)
          .WithMany()
          .HasForeignKey(e => e.UserId)
          .OnDelete(DeleteBehavior.Cascade);
    entity.HasIndex(e => e.TokenHash);
    entity.HasIndex(e => new { e.UserId, e.ExpiresAt });
});
```

### Expected SQL Schema

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|-------------|
| Id | INTEGER | NO | IDENTITY | PRIMARY KEY |
| UserId | INTEGER | NO | - | FK to users(Id) CASCADE |
| TokenHash | VARCHAR(256) | NO | - | INDEXED |
| ExpiresAt | TIMESTAMPTZ | NO | - | - |
| IsUsed | BOOLEAN | NO | FALSE | - |
| CreatedAt | TIMESTAMPTZ | NO | NOW() | - |
| UsedAt | TIMESTAMPTZ | YES | NULL | - |

**Indexes:**
1. `PK_PasswordResetTokens` on `Id`
2. `IX_PasswordResetTokens_TokenHash` on `TokenHash`
3. `IX_PasswordResetTokens_UserId_ExpiresAt` on `(UserId, ExpiresAt)`

**Foreign Keys:**
- `FK_PasswordResetTokens_Users_UserId`: `UserId` → `users(Id)` ON DELETE CASCADE

### Impact of Missing Table
- Password reset API endpoint returns 500 error
- Users cannot recover forgotten passwords
- Backend expects this table when processing forgot-password requests

---

## 3. Missing Table #2: token_break_adjustments

### Purpose
Track time adjustments for waiting tokens when radiologist takes bio breaks.

### Entity Definition
**File:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` lines 92-98

```csharp
public class TokenBreakAdjustment
{
    public int Id { get; set; }
    public string TokenId { get; set; }          // FK to tokens
    public int BreakLogId { get; set; }          // FK to BreakLogs
    public int AdjustmentMinutes { get; set; } = 15;
    public DateTime AppliedAt { get; set; }
    public Token Token { get; set; } = null!;
    public BreakLog BreakLog { get; set; } = null!;
}
```

### DbContext Configuration
**File:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` lines 243-265

```csharp
modelBuilder.Entity<TokenBreakAdjustment>(entity =>
{
    entity.ToTable("token_break_adjustments");
    entity.HasKey(e => e.Id);
    
    // Unique constraint: one adjustment per token per break
    entity.HasIndex(e => new { e.TokenId, e.BreakLogId })
          .IsUnique()
          .HasDatabaseName("IX_token_break_adjustments_token_break");
    
    // FK to Token - RESTRICT to preserve history
    entity.HasOne(e => e.Token)
          .WithMany()
          .HasForeignKey(e => e.TokenId)
          .OnDelete(DeleteBehavior.Restrict);
          
    // FK to BreakLog - CASCADE cleanup
    entity.HasOne(e => e.BreakLog)
          .WithMany()
          .HasForeignKey(e => e.BreakLogId)
          .OnDelete(DeleteBehavior.Cascade);
});
```

### Expected SQL Schema

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|-------------|
| Id | INTEGER | NO | IDENTITY | PRIMARY KEY |
| TokenId | TEXT | NO | - | FK to tokens(Id) RESTRICT |
| BreakLogId | INTEGER | NO | - | FK to BreakLogs(Id) CASCADE |
| AdjustmentMinutes | INTEGER | NO | 15 | - |
| AppliedAt | TIMESTAMPTZ | NO | NOW() | - |

**Indexes:**
1. `PK_token_break_adjustments` on `Id`
2. `IX_token_break_adjustments_BreakLogId` on `BreakLogId`
3. `IX_token_break_adjustments_token_break` UNIQUE on `(TokenId, BreakLogId)`

**Foreign Keys:**
- `FK_token_break_adjustments_tokens_TokenId`: `TokenId` → `tokens(Id)` ON DELETE RESTRICT
- `FK_token_break_adjustments_BreakLogs_BreakLogId`: `BreakLogId` → `BreakLogs(Id)` ON DELETE CASCADE

### Impact of Missing Table
- **GET /api/rooms/{roomId}/break-adjustments** returns 500 error
- **Repeated 500 errors** (called every few seconds by frontend polling)
- Investigation room UI cannot display break adjustment times
- Tokens don't get time adjustments during bio breaks

**Code Reference:**
- **Service:** `ResourceService.GetTokenBreakAdjustmentsAsync()` line 478
- **Controller:** `RoomsController.GetBreakAdjustments()` line 61
- **Frontend:** `investigation-room.component.ts` calls this in `fetchTokenBreakAdjustments()` line 475

**Migration:** `20261130161340_AddTokenBreakAdjustments.cs`

---

## 4. Missing Table #3: active_discussion_assignments

### Purpose
Track participants in active expert discussions (Phase 2 feature). Enforces cross-role exclusivity: one user can only be in ONE active discussion at a time, regardless of role.

### Entity Definition
**File:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` lines 100-110

```csharp
public class ActiveDiscussionAssignment
{
    public int Id { get; set; }
    public string ConsultationRequestId { get; set; }  // FK to consultation_requests
    public int UserId { get; set; }                    // FK to users
    public string Role { get; set; }                   // requesting_doctor, consulting_doctor, duty_cover_person
    public DateTime AssignedAt { get; set; }
    public ConsultationRequest ConsultationRequest { get; set; } = null!;
    public User User { get; set; } = null!;
}
```

### DbContext Configuration
**File:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` lines 267-293

```csharp
modelBuilder.Entity<ActiveDiscussionAssignment>(entity =>
{
    entity.ToTable("active_discussion_assignments");
    entity.HasKey(e => e.Id);
    
    // CRITICAL: Cross-role uniqueness constraint
    // One user can only be in ONE active discussion across ALL roles
    entity.HasIndex(e => e.UserId)
          .IsUnique()
          .HasDatabaseName("UQ_ActiveDiscussionAssignments_UserId");
    
    // Index on ConsultationRequestId for efficient cleanup
    entity.HasIndex(e => e.ConsultationRequestId)
          .HasDatabaseName("IX_ActiveDiscussionAssignments_ConsultationRequestId");
    
    // Foreign key to ConsultationRequest - CASCADE delete
    entity.HasOne(e => e.ConsultationRequest)
          .WithMany()
          .HasForeignKey(e => e.ConsultationRequestId)
          .OnDelete(DeleteBehavior.Cascade);
    
    // Foreign key to User - CASCADE delete
    entity.HasOne(e => e.User)
          .WithMany()
          .HasForeignKey(e => e.UserId)
          .OnDelete(DeleteBehavior.Cascade);
});
```

### Expected SQL Schema

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|-------------|
| Id | INTEGER | NO | IDENTITY | PRIMARY KEY |
| ConsultationRequestId | TEXT | NO | - | FK to consultation_requests(Id) CASCADE |
| UserId | INTEGER | NO | - | FK to users(Id) CASCADE, UNIQUE |
| Role | TEXT | NO | - | Values: requesting_doctor, consulting_doctor, duty_cover_person |
| AssignedAt | TIMESTAMPTZ | NO | NOW() | - |

**Indexes:**
1. `PK_active_discussion_assignments` on `Id`
2. `UQ_ActiveDiscussionAssignments_UserId` UNIQUE on `UserId`
3. `IX_ActiveDiscussionAssignments_ConsultationRequestId` on `ConsultationRequestId`

**Foreign Keys:**
- `FK_active_discussion_assignments_consultation_requests_ConsultationRequestId`: `ConsultationRequestId` → `consultation_requests(Id)` ON DELETE CASCADE
- `FK_active_discussion_assignments_users_UserId`: `UserId` → `users(Id)` ON DELETE CASCADE

### Impact of Missing Table
- Phase 2 expert discussion features unavailable
- Cannot track who is currently in active discussions
- User availability checks fail
- Background service cleaning up expired discussions will fail (but gracefully - returns 0 rows)

**Migration:** `20261201132227_AddExpertDiscussionPhase2.cs`

---

## 5. Missing Table #4: machine_staff_assignments

### Purpose
Junction table for 5-role machine staff assignments (Radiologist, Nurse, Technician, PGStudent, Intern). Replaces legacy string fields in `machines` table with normalized User IDs.

### Entity Definition
**File:** `backend/Radiology.Domain/Entities/MachineStaffAssignment.cs`

```csharp
public class MachineStaffAssignment
{
    public int Id { get; set; }
    public string MachineId { get; set; }     // FK to machines
    public int UserId { get; set; }           // FK to users
    public string Role { get; set; }          // Radiologist, Nurse, Technician, PGStudent, Intern
    public DateTime AssignedAt { get; set; }
    public string? AssignedBy { get; set; }   // Admin or HOD name
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public Machine? Machine { get; set; }
    public User? User { get; set; }
}
```

### DbContext Configuration
**File:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` lines 294-338

```csharp
modelBuilder.Entity<MachineStaffAssignment>(entity =>
{
    entity.ToTable("machine_staff_assignments");
    entity.HasKey(e => e.Id);
    
    entity.Property(e => e.MachineId).IsRequired().HasMaxLength(50);
    entity.Property(e => e.Role).IsRequired().HasMaxLength(50);
    entity.Property(e => e.AssignedBy).HasMaxLength(255);
    
    // CRITICAL: UNIQUE constraint on (MachineId, Role)
    // Ensures only one staff per role per machine
    entity.HasIndex(e => new { e.MachineId, e.Role })
          .IsUnique()
          .HasDatabaseName("UQ_MachineStaffAssignments_Machine_Role");
    
    // Indexes for query optimization
    entity.HasIndex(e => e.MachineId)
          .HasDatabaseName("IX_MachineStaffAssignments_MachineId");
    entity.HasIndex(e => e.UserId)
          .HasDatabaseName("IX_MachineStaffAssignments_UserId");
    entity.HasIndex(e => e.Role)
          .HasDatabaseName("IX_MachineStaffAssignments_Role");
    
    // Foreign key to Machine - CASCADE delete
    entity.HasOne(e => e.Machine)
          .WithMany(m => m.StaffAssignments)
          .HasForeignKey(e => e.MachineId)
          .OnDelete(DeleteBehavior.Cascade);
    
    // Foreign key to User - CASCADE delete
    entity.HasOne(e => e.User)
          .WithMany(u => u.MachineAssignments)
          .HasForeignKey(e => e.UserId)
          .OnDelete(DeleteBehavior.Cascade);
});
```

### Expected SQL Schema

| Column | Type | Nullable | Default | Constraints |
|--------|------|----------|---------|-------------|
| Id | INTEGER | NO | IDENTITY | PRIMARY KEY |
| MachineId | VARCHAR(50) | NO | - | FK to machines(Id) CASCADE |
| UserId | INTEGER | NO | - | FK to users(Id) CASCADE |
| Role | VARCHAR(50) | NO | - | Values: Radiologist, Nurse, Technician, PGStudent, Intern |
| AssignedAt | TIMESTAMPTZ | NO | NOW() | - |
| AssignedBy | VARCHAR(255) | YES | NULL | - |
| CreatedAt | TIMESTAMPTZ | NO | NOW() | - |
| UpdatedAt | TIMESTAMPTZ | YES | NULL | - |

**Indexes:**
1. `PK_machine_staff_assignments` on `Id`
2. `UQ_MachineStaffAssignments_Machine_Role` UNIQUE on `(MachineId, Role)`
3. `IX_MachineStaffAssignments_MachineId` on `MachineId`
4. `IX_MachineStaffAssignments_UserId` on `UserId`
5. `IX_MachineStaffAssignments_Role` on `Role`

**Foreign Keys:**
- `FK_machine_staff_assignments_machines_MachineId`: `MachineId` → `machines(Id)` ON DELETE CASCADE
- `FK_machine_staff_assignments_users_UserId`: `UserId` → `users(Id)` ON DELETE CASCADE

### Impact of Missing Table
- 5-role machine staff assignment feature unavailable
- API endpoints for assigning/removing staff return 500 errors:
  - POST /api/machines/{machineId}/assign-staff
  - GET /api/machines/{machineId}/staff-assignments
  - DELETE /api/machines/{machineId}/staff-assignments/{role}
- Cannot assign PGStudents, Interns to machines
- Relies on legacy string fields in `machines` table (Doctor, Nurse, Assistant)

**Migration:** `20261202140654_AddMachineStaffAssignments.cs`

---

## 6. Missing Columns in consultation_requests Table

### Current State
**Neon Production:** 18 columns (original schema)
**Expected:** 23 columns (original + 5 Phase 2 columns)

### Missing Phase 2 Columns

| Column Name | Type | Nullable | Default | Purpose |
|-------------|------|----------|---------|---------|
| DutyCoverCategory | TEXT | YES | NULL | Role of duty-cover person (PGStudent, UGStudent, Intern, Nurse, Technician) |
| DutyCoverPersonId | INTEGER | YES | NULL | User.Id of duty-cover staff |
| RequestedDurationMinutes | INTEGER | YES | NULL | Requested discussion duration (5-60 minutes) |
| StartedAt | TIMESTAMPTZ | YES | NULL | When discussion actually started (InConsultation status) |
| EndedAt | TIMESTAMPTZ | YES | NULL | When discussion ended (Completed status) |

### Entity Definition
**File:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` lines 56-60

```csharp
// ✅ NEW PHASE 2 FIELDS
public int? DutyCoverPersonId { get; set; }
public string? DutyCoverCategory { get; set; }
public int? RequestedDurationMinutes { get; set; }
public DateTime? StartedAt { get; set; }
public DateTime? EndedAt { get; set; }
```

### DbContext Configuration
**File:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` lines 224-232

```csharp
modelBuilder.Entity<ConsultationRequest>(entity =>
{
    entity.ToTable("consultation_requests");
    entity.HasKey(e => e.Id);
    entity.Property(e => e.Status).HasConversion(
        v => v.ToString().ToLower(),
        v => ParseDiscussionStatus(v)
    );
    // ⚠️ No explicit column name mapping for Phase 2 fields
    // EF Core uses property names as-is (PascalCase)
});
```

### Impact of Missing Columns

**Direct SQL Query Failures:**
- **ExpertDiscussionExpirationService** (background service) crashes every 1 minute
- Error: `SQLSTATE 42703: column "StartedAt" does not exist`
- Query at line 55-66 in `ExpertDiscussionExpirationService.cs`:

```csharp
var completedIds = await db.Database
    .SqlQueryRaw<string>(@"
        UPDATE consultation_requests
        SET ""Status"" = 'completed',
            ""EndedAt"" = @p0,
            ""UpdatedAt"" = @p0
        WHERE ""Status"" = 'in_consultation'
          AND ""StartedAt"" IS NOT NULL              -- ❌ Column doesn't exist
          AND ""RequestedDurationMinutes"" IS NOT NULL
          AND ""EndedAt"" IS NULL
          AND (""StartedAt"" + (""RequestedDurationMinutes"" || ' minutes')::INTERVAL) <= @p0
        RETURNING ""Id""",
        now)
    .ToListAsync();
```

**EF Core Query Failures:**
- GET /api/consultations/doctor/{id} returns 500 error
- EF Core expects columns in entity mapping
- When querying `ConsultationRequests` DbSet, PostgreSQL throws error for missing columns

**Feature Unavailability:**
- Cannot track discussion start/end times
- Cannot enforce duration limits
- Cannot assign duty-cover staff
- Cannot auto-complete expired discussions

**Migration:** `20261201132227_AddExpertDiscussionPhase2.cs`

---

## 7. PostgreSQL Column Name Analysis

### Case Sensitivity Rules

**PostgreSQL Identifier Behavior:**
1. Unquoted identifiers → Folded to lowercase
   ```sql
   SELECT StartedAt FROM table;  -- Becomes: startedat
   ```

2. Quoted identifiers → Case preserved exactly
   ```sql
   SELECT "StartedAt" FROM table;  -- Remains: StartedAt
   ```

### How EF Core Creates Columns

**Migration Code:**
```csharp
migrationBuilder.AddColumn<DateTime>(
    name: "StartedAt",  // Quoted string
    table: "consultation_requests",
    type: "timestamp with time zone",
    nullable: true);
```

**Generated SQL:**
```sql
ALTER TABLE consultation_requests 
ADD COLUMN "StartedAt" timestamp with time zone NULL;
```

**Result:** Column created with exact name `StartedAt` (case-sensitive)

### Why Raw SQL Query is Correct

**Code:**
```csharp
AND ""StartedAt"" IS NOT NULL
```

**In C# string literal:**
- `"` = C# string delimiter
- `""` = Escaped quote (becomes single `"` in SQL)

**Executed SQL:**
```sql
AND "StartedAt" IS NOT NULL
```

✅ **Column name usage is correct. The issue is the column doesn't exist.**

---

## 8. Comparison with Local vs Production

### Local Development Database
**Location:** `localhost:5432/radiology_db`
**Migration Status:**
```
✅ 20261130161228_InitialSchema (Applied)
✅ 20261130161340_AddTokenBreakAdjustments (Applied)
✅ 20261201132227_AddExpertDiscussionPhase2 (Applied)
✅ 20261202140654_AddMachineStaffAssignments (Applied)
```

**Tables:** 21 (all entities)
**consultation_requests columns:** 23 (original + Phase 2)

### Neon Production Database
**Location:** Neon hosted PostgreSQL (`neondb`)
**Migration Status:**
```
❌ 0 migrations recorded in __EFMigrationsHistory
```

**Tables:** 18 (missing 3 new tables)
**consultation_requests columns:** 18 (missing 5 Phase 2 columns)

**Why Migration History is Empty:**
- Database likely created manually or via SQL scripts
- Initial data seeded without EF Core migrations
- Application deployed before migration tracking enabled
- `__EFMigrationsHistory` table may not exist

---

## 9. Generated SQL Migration Script

**File:** `NEON_PRODUCTION_MIGRATION.sql`

**Features:**
1. **Idempotent:** Safe to run multiple times
2. **Additive-only:** No deletions, no data modification
3. **Preserves existing data:** All new columns nullable
4. **Transaction-wrapped:** All-or-nothing execution
5. **Verification included:** Post-migration checks

**Structure:**
- Section 1: Create `PasswordResetTokens` table
- Section 2: Create `token_break_adjustments` table
- Section 3: Add 5 columns to `consultation_requests`
- Section 4: Create `active_discussion_assignments` table
- Section 5: Create `machine_staff_assignments` table
- Section 6: Verification queries
- Section 7: Rollback script (emergency use)

**Safety Measures:**
- Uses `DO $$ ... END $$` blocks for conditional execution
- Checks existence before creating tables/columns
- All foreign keys defined with appropriate CASCADE/RESTRICT
- All unique constraints defined
- All indexes created for performance
- Logs progress with RAISE NOTICE

---

## 10. Detailed Change Breakdown

### 10.1 PasswordResetTokens Table

**New Table:** `public."PasswordResetTokens"`

**Columns:**
```sql
"Id" INTEGER IDENTITY PRIMARY KEY
"UserId" INTEGER NOT NULL (FK to users)
"TokenHash" VARCHAR(256) NOT NULL
"ExpiresAt" TIMESTAMPTZ NOT NULL
"IsUsed" BOOLEAN NOT NULL DEFAULT FALSE
"CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
"UsedAt" TIMESTAMPTZ NULL
```

**Indexes:**
- `IX_PasswordResetTokens_TokenHash`
- `IX_PasswordResetTokens_UserId_ExpiresAt`

**Foreign Keys:**
- `FK_PasswordResetTokens_Users_UserId` → users(Id) CASCADE

**Data Impact:** None (new table, no existing data)

---

### 10.2 token_break_adjustments Table

**New Table:** `public."token_break_adjustments"`

**Columns:**
```sql
"Id" INTEGER IDENTITY PRIMARY KEY
"TokenId" TEXT NOT NULL (FK to tokens)
"BreakLogId" INTEGER NOT NULL (FK to BreakLogs)
"AdjustmentMinutes" INTEGER NOT NULL DEFAULT 15
"AppliedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

**Indexes:**
- `IX_token_break_adjustments_BreakLogId`
- `IX_token_break_adjustments_token_break` UNIQUE

**Foreign Keys:**
- `FK_token_break_adjustments_tokens_TokenId` → tokens(Id) RESTRICT
- `FK_token_break_adjustments_BreakLogs_BreakLogId` → BreakLogs(Id) CASCADE

**Data Impact:** None (new table, no existing data)

---

### 10.3 consultation_requests Column Additions

**Existing Table:** `public."consultation_requests"`

**New Columns:**
```sql
"DutyCoverCategory" TEXT NULL
"DutyCoverPersonId" INTEGER NULL
"EndedAt" TIMESTAMPTZ NULL
"RequestedDurationMinutes" INTEGER NULL
"StartedAt" TIMESTAMPTZ NULL
```

**Indexes:** None (columns added without indexes)

**Foreign Keys:** None (DutyCoverPersonId not enforced as FK)

**Data Impact:** 
- ✅ All existing rows preserved
- ✅ New columns NULL for existing rows
- ✅ No default values (NULL is default)
- ✅ No data migration needed

---

### 10.4 active_discussion_assignments Table

**New Table:** `public."active_discussion_assignments"`

**Columns:**
```sql
"Id" INTEGER IDENTITY PRIMARY KEY
"ConsultationRequestId" TEXT NOT NULL (FK to consultation_requests)
"UserId" INTEGER NOT NULL (FK to users, UNIQUE)
"Role" TEXT NOT NULL
"AssignedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

**Indexes:**
- `IX_ActiveDiscussionAssignments_ConsultationRequestId`
- `UQ_ActiveDiscussionAssignments_UserId` UNIQUE

**Foreign Keys:**
- `FK_active_discussion_assignments_consultation_requests_ConsultationRequestId` → consultation_requests(Id) CASCADE
- `FK_active_discussion_assignments_users_UserId` → users(Id) CASCADE

**Data Impact:** None (new table, no existing data)

---

### 10.5 machine_staff_assignments Table

**New Table:** `public."machine_staff_assignments"`

**Columns:**
```sql
"Id" INTEGER IDENTITY PRIMARY KEY
"MachineId" VARCHAR(50) NOT NULL (FK to machines)
"UserId" INTEGER NOT NULL (FK to users)
"Role" VARCHAR(50) NOT NULL
"AssignedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
"AssignedBy" VARCHAR(255) NULL
"CreatedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
"UpdatedAt" TIMESTAMPTZ NULL
```

**Indexes:**
- `UQ_MachineStaffAssignments_Machine_Role` UNIQUE
- `IX_MachineStaffAssignments_MachineId`
- `IX_MachineStaffAssignments_UserId`
- `IX_MachineStaffAssignments_Role`

**Foreign Keys:**
- `FK_machine_staff_assignments_machines_MachineId` → machines(Id) CASCADE
- `FK_machine_staff_assignments_users_UserId` → users(Id) CASCADE

**Data Impact:** None (new table, no existing data)

---

## 11. Risk Assessment

### Low Risk Changes ✅
- **PasswordResetTokens table:** New table, no dependencies on existing data
- **token_break_adjustments table:** New table, no dependencies on existing data
- **active_discussion_assignments table:** New table, no dependencies on existing data
- **machine_staff_assignments table:** New table, no dependencies on existing data

### Medium Risk Changes ⚠️
- **consultation_requests columns:** Adds nullable columns to existing table
  - **Risk:** EF Core queries expect these columns
  - **Mitigation:** All nullable, no defaults, no data modification
  - **Validation:** Test GET /api/consultations endpoints after migration

### Zero Risk ✅
- **No data deletion**
- **No data modification**
- **No existing columns altered**
- **No existing indexes dropped**
- **All new columns nullable**
- **Transaction-wrapped (rollback on failure)**

---

## 12. Validation Procedure

### Step 1: Pre-Migration Verification

**Check existing tables:**
```sql
SELECT tablename 
FROM pg_tables 
WHERE schemaname = 'public' 
ORDER BY tablename;
```
Expected: 18 tables

**Check consultation_requests columns:**
```sql
SELECT column_name 
FROM information_schema.columns 
WHERE table_schema = 'public' 
AND table_name = 'consultation_requests'
ORDER BY ordinal_position;
```
Expected: 18 columns

---

### Step 2: Execute Migration

**Method 1: psql command line**
```bash
psql -h <neon-host> -U <username> -d neondb -f NEON_PRODUCTION_MIGRATION.sql
```

**Method 2: Neon SQL Editor**
- Copy contents of `NEON_PRODUCTION_MIGRATION.sql`
- Paste into Neon SQL Editor
- Review and execute

**Method 3: pgAdmin**
- Connect to Neon database
- Open Query Tool
- Load `NEON_PRODUCTION_MIGRATION.sql`
- Execute

---

### Step 3: Post-Migration Verification

**Check new tables exist:**
```sql
SELECT COUNT(*) as new_tables_count
FROM pg_tables 
WHERE schemaname = 'public' 
AND tablename IN ('PasswordResetTokens', 'token_break_adjustments', 
                   'active_discussion_assignments', 'machine_staff_assignments');
```
Expected: 4

**Check new columns exist:**
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name = 'consultation_requests'
AND column_name IN ('DutyCoverCategory', 'DutyCoverPersonId', 'EndedAt', 
                     'RequestedDurationMinutes', 'StartedAt')
ORDER BY column_name;
```
Expected: 5 rows

**Check foreign keys:**
```sql
SELECT tc.table_name, tc.constraint_name, ccu.table_name AS foreign_table_name
FROM information_schema.table_constraints AS tc
JOIN information_schema.constraint_column_usage AS ccu
  ON tc.constraint_name = ccu.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_name IN ('PasswordResetTokens', 'token_break_adjustments', 
                       'active_discussion_assignments', 'machine_staff_assignments')
ORDER BY tc.table_name;
```
Expected: 7 foreign keys

---

### Step 4: Application Testing

**Test Background Service:**
- Monitor Render logs for 2 minutes
- Should NOT see: `column "StartedAt" does not exist`
- Should see: `Expert Discussion Expiration Service started.` (no errors)

**Test API Endpoints:**
```bash
# Test consultations endpoint
curl https://radiology-backend-tbnu.onrender.com/api/consultations/doctor/1

# Test break adjustments endpoint
curl https://radiology-backend-tbnu.onrender.com/api/rooms/room-xray201/break-adjustments

# Expected: 200 OK (not 500 error)
```

**Test Password Reset:**
- Attempt password reset from frontend
- Should receive email with reset link
- Should be able to reset password successfully

---

## 13. Rollback Procedure

**If migration needs to be reverted:**

```sql
BEGIN;

-- Drop tables (reverse order)
DROP TABLE IF EXISTS public."machine_staff_assignments" CASCADE;
DROP TABLE IF EXISTS public."active_discussion_assignments" CASCADE;
DROP TABLE IF EXISTS public."token_break_adjustments" CASCADE;
DROP TABLE IF EXISTS public."PasswordResetTokens" CASCADE;

-- Drop columns
ALTER TABLE public."consultation_requests" DROP COLUMN IF EXISTS "StartedAt";
ALTER TABLE public."consultation_requests" DROP COLUMN IF EXISTS "RequestedDurationMinutes";
ALTER TABLE public."consultation_requests" DROP COLUMN IF EXISTS "EndedAt";
ALTER TABLE public."consultation_requests" DROP COLUMN IF EXISTS "DutyCoverPersonId";
ALTER TABLE public."consultation_requests" DROP COLUMN IF EXISTS "DutyCoverCategory";

COMMIT;
```

**Warning:** This will delete all data in new tables! Use only if critical issue discovered.

---

## 14. Recommended Action Plan

### Phase 1: Preparation (5 minutes)
1. ✅ Review `NEON_PRODUCTION_MIGRATION.sql` script
2. ✅ Backup Neon database (Neon provides automatic backups)
3. ✅ Notify stakeholders of maintenance window

### Phase 2: Execution (2 minutes)
1. Execute migration script on Neon database
2. Monitor for errors
3. Verify completion messages

### Phase 3: Verification (5 minutes)
1. Run post-migration verification queries
2. Check Render application logs
3. Test affected API endpoints
4. Confirm background service no longer crashes

### Phase 4: Monitoring (30 minutes)
1. Monitor Render logs for errors
2. Monitor frontend for console errors
3. Test password reset functionality
4. Test bio break adjustments
5. Confirm expert discussion features work

**Total Estimated Time:** 45 minutes (including monitoring)

---

## 15. Conclusion

**Root Cause:** Neon database missing 4 tables and 5 columns that EF Core backend expects.

**Solution:** Execute `NEON_PRODUCTION_MIGRATION.sql` to add missing schema objects.

**Safety:** All changes are additive, nullable, and transaction-wrapped. Zero risk to existing data.

**Impact:** Fixes 3 production errors, enables 4 features (password reset, bio breaks, expert discussions Phase 2, 5-role assignments).

**Recommendation:** Execute migration during low-traffic period with monitoring.
