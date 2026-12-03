# Expert Discussion Feature - Phase 2 Revised Implementation Plan

**Date**: 2025-01-29 (Revised)  
**Status**: Awaiting Approval  
**Based On**: EXPERT_DISCUSSION_PHASE1_INSPECTION_REPORT.md + 9 Mandatory Corrections

---

## Executive Summary

This plan implements Expert Discussion functionality in the Investigation Room with **9 mandatory corrections** incorporated based on actual codebase inspection:

1. ✅ **Actual staff records only** - Query existing Users table, return empty list if no staff exist in category
2. ✅ **Actual BreakLog structure** - Use `BreakLogs` table with `BreakStart`/`BreakEnd` nullable DateTime fields
3. ✅ **Mandatory duty coverage** - Duty-cover person is REQUIRED (not optional) and validated as distinct from requester and consultant
4. ✅ **Duration persistence** - Duration saved in `/send`, used when `/start` is called, calculate ExpectedEndAt = StartedAt + RequestedDurationMinutes
5. ✅ **Correct availability scope** - Block requesting radiologist, consulting doctor AND duty-cover person during discussion
6. ✅ **Concurrency-safe expiration** - Use PostgreSQL `UPDATE ... WHERE` with idempotency to prevent duplicate completions across multiple backend instances
7. ✅ **UTC consistency** - Use `timestamptz`, backend calculates all timing, frontend displays only
8. ✅ **Authorization** - Enforce role-based permissions for accept/start/end operations
9. ✅ **Preservation** - Zero changes to Bio Break, patient queues, workflows, or other pages

---

## Codebase Inspection Findings

### Existing Entities (Actual Structure)

**User Entity** (`backend/Radiology.Domain/Entities/User.cs`):
- `Id` (int, PK)
- `EmployeeId` (string)
- `Name` (string)
- `Email` (string)
- `Role` (UserRole enum)
- `IsActive` (bool)
- Navigation: `ICollection<BreakLogs>`

**Current UserRole Enum** (`backend/Radiology.Domain/Enums/DomainEnums.cs`):
```csharp
public enum UserRole { Admin, HOD, Receptionist, Radiologist, Nurse, Technician }
```
⚠️ **Missing**: `PGStudent`, `UGStudent`, `Intern`

**BreakLog Entity** (`backend/Radiology.Domain/Entities/WorkAndConsultation.cs`):
- `Id` (int, PK)
- `UserId` (int, FK → Users)
- `RoomId` (string, nullable)
- `BreakStart` (DateTime?, nullable, `timestamptz`)
- `BreakEnd` (DateTime?, nullable, `timestamptz`)
- `Reason` (string, nullable)
- `DurationMinutes` (int, nullable)
- `CreatedAt` (DateTime, `timestamptz`)
- Navigation: `User` (not null)

**ConsultationRequest Entity** (Existing, `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`):
- `Id` (string, PK, e.g., "req-001")
- `Type` (string, default "expert_discussion")
- `FromDoctorId` (string)
- `FromDoctorName` (string)
- `FromRoomId` (string)
- `FromRoomName` (string)
- `ToDoctorId` (string) ← **CONSULTING DOCTOR**
- `ToDoctorName` (string)
- `PatientId` (int)
- `TokenNumber` (string)
- `PatientName` (string)
- `Protocol` (string)
- `Notes` (string)
- `Status` (DiscussionStatus enum)
- `TimestampStr` (string, nullable)
- `ReassignmentDetails` (string, nullable)
- `CreatedAt` (DateTime, `timestamptz`)
- `UpdatedAt` (DateTime?, `timestamptz`)

⚠️ **Missing 5 fields**:
- `StartedAt` (DateTime?)
- `RequestedDurationMinutes` (int?)
- `EndedAt` (DateTime?)
- `DutyCoverPersonId` (int?)
- `DutyCoverCategory` (string?)

### Existing Availability Logic

**Bio Break Logic** (`backend/Radiology.Infrastructure/Services/ResourceService.cs`):
```csharp
// Existing query to find active break in a room:
var activeBreak = await _db.BreakLogs
    .Where(b => b.RoomId == roomId && b.BreakEnd == null)
    .FirstOrDefaultAsync();
```

**Availability Check Pattern**:
- Active break = `BreakEnd == null`
- Break ended = `BreakEnd != null`
- **LIMITATION**: Current code checks by `RoomId`, not by `UserId`
- **REQUIRED CHANGE**: Must query `BreakLogs.UserId` to check doctor availability

---

## Database Changes

### 1. Extend `UserRole` Enum
**File**: `backend/Radiology.Domain/Enums/DomainEnums.cs`

```csharp
public enum UserRole
{
    Admin = 0,
    HOD = 1,
    Receptionist = 2,
    Radiologist = 3,
    Nurse = 4,
    Technician = 5,
    PGStudent = 6,      // NEW - postgraduate medical student
    UGStudent = 7,      // NEW - undergraduate medical student
    Intern = 8          // NEW - medical intern
}
```

⚠️ **IMPORTANT**: Adding enum values does NOT create Users records. No dummy seeding allowed.

---

### 2. Add Fields to `ConsultationRequest` Entity
**File**: `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`

```csharp
public class ConsultationRequest
{
    // ... all existing fields unchanged ...
    
    // NEW TIMING FIELDS
    public DateTime? StartedAt { get; set; }              // UTC timestamp when discussion actually started (set by /start endpoint)
    public int? RequestedDurationMinutes { get; set; }    // Duration requested (5-60 mins, saved when request created)
    public DateTime? EndedAt { get; set; }                // UTC timestamp when discussion ended (manual or auto)
    
    // NEW DUTY-COVER FIELDS (MANDATORY - not optional)
    public int? DutyCoverPersonId { get; set; }           // FK to Users table (nullable for existing records, required for new requests)
    public string? DutyCoverCategory { get; set; }        // "Radiologist", "PGStudent", "UGStudent", or "Intern"
    
    // Navigation property
    public ICollection<ActiveDiscussionAssignment> ActiveAssignments { get; set; } = new List<ActiveDiscussionAssignment>();
}
```

---

### 2a. Add `ActiveDiscussionAssignment` Entity (NEW)
**File**: `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`

```csharp
public class ActiveDiscussionAssignment
{
    public int Id { get; set; }
    public string ConsultationRequestId { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string Role { get; set; } = string.Empty;  // "requesting_doctor", "consulting_doctor", "duty_cover_person"
    public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
    
    // Navigation properties
    public ConsultationRequest ConsultationRequest { get; set; } = null!;
    public User User { get; set; } = null!;
}
```

---

### 2b. Update `RadiologyDbContext` Configuration
**File**: `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs`

```csharp
// Add DbSet
public DbSet<ActiveDiscussionAssignment> ActiveDiscussionAssignments => Set<ActiveDiscussionAssignment>();

// Add to OnModelCreating
modelBuilder.Entity<ActiveDiscussionAssignment>(entity =>
{
    entity.ToTable("active_discussion_assignments");
    entity.HasKey(e => e.Id);
    
    entity.Property(e => e.Role)
          .IsRequired()
          .HasMaxLength(20);
    
    // ✅ CRITICAL: Unique constraint on UserId enforces cross-role uniqueness
    entity.HasIndex(e => e.UserId)
          .IsUnique()
          .HasDatabaseName("UQ_ActiveDiscussionAssignments_UserId");
    
    entity.HasIndex(e => e.ConsultationRequestId)
          .HasDatabaseName("IX_ActiveDiscussionAssignments_ConsultationRequestId");
    
    entity.HasIndex(e => e.Role)
          .HasDatabaseName("IX_ActiveDiscussionAssignments_Role");
    
    entity.HasOne(e => e.ConsultationRequest)
          .WithMany(cr => cr.ActiveAssignments)
          .HasForeignKey(e => e.ConsultationRequestId)
          .OnDelete(DeleteBehavior.Cascade);  // Auto-delete assignments when discussion deleted
    
    entity.HasOne(e => e.User)
          .WithMany()
          .HasForeignKey(e => e.UserId)
          .OnDelete(DeleteBehavior.Cascade);
});
```

---

### 3. EF Core Migration
**Command**: `dotnet ef migrations add AddExpertDiscussionTimingAndDutyCover --project backend/Radiology.Infrastructure --startup-project backend/Radiology.Api`

**Migration SQL** (PostgreSQL):
```sql
-- Step 1: Add new columns to consultation_requests (nullable to allow existing records)
ALTER TABLE consultation_requests
    ADD COLUMN started_at TIMESTAMP WITH TIME ZONE NULL,
    ADD COLUMN requested_duration_minutes INTEGER NULL,
    ADD COLUMN ended_at TIMESTAMP WITH TIME ZONE NULL,
    ADD COLUMN duty_cover_person_id INTEGER NULL,
    ADD COLUMN duty_cover_category VARCHAR(50) NULL;

-- Step 2: Add foreign key constraint
-- Note: User.Id is INTEGER (identity PK), ConsultationRequest.DutyCoverPersonId is INTEGER
ALTER TABLE consultation_requests
    ADD CONSTRAINT FK_ConsultationRequests_Users_DutyCoverPersonId
    FOREIGN KEY (duty_cover_person_id) REFERENCES users(id) ON DELETE SET NULL;

-- Step 3: Add partial index for performance on active discussion queries
-- Note: Status is stored as TEXT (lowercase string: 'in_consultation', not enum integer)
CREATE INDEX IX_ConsultationRequests_Status_StartedAt 
    ON consultation_requests(status, started_at)
    WHERE status = 'in_consultation' AND started_at IS NOT NULL;

-- Step 4: Create normalized active assignment table for cross-role uniqueness enforcement
-- This table stores ONE ROW per user per active discussion
-- Purpose: Prevent User 12 from being FromDoctorId in Discussion A AND ToDoctorId in Discussion B
CREATE TABLE active_discussion_assignments (
    id SERIAL PRIMARY KEY,
    consultation_request_id TEXT NOT NULL,
    user_id INTEGER NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('requesting_doctor', 'consulting_doctor', 'duty_cover_person')),
    assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    -- Foreign keys
    CONSTRAINT FK_ActiveDiscussionAssignments_ConsultationRequest
        FOREIGN KEY (consultation_request_id) 
        REFERENCES consultation_requests(id) 
        ON DELETE CASCADE,
    
    CONSTRAINT FK_ActiveDiscussionAssignments_User
        FOREIGN KEY (user_id) 
        REFERENCES users(id) 
        ON DELETE CASCADE,
    
    -- ✅ CRITICAL: Enforce cross-role uniqueness per user
    -- One user can only be in ONE active discussion across ALL roles
    CONSTRAINT UQ_ActiveDiscussionAssignments_UserId
        UNIQUE (user_id)
);

-- Index for fast lookup by consultation request (for cleanup)
CREATE INDEX IX_ActiveDiscussionAssignments_ConsultationRequestId 
    ON active_discussion_assignments(consultation_request_id);

-- Index for role-based queries (optional, for reporting)
CREATE INDEX IX_ActiveDiscussionAssignments_Role 
    ON active_discussion_assignments(role);
```

---

## Backend Implementation

### 1. New API Endpoints

#### **GET `/api/users/duty-cover`**
**Purpose**: Get available staff for consulting doctor OR duty-cover selection

**Query Parameters**:
- `category` (required): "Radiologist" | "PGStudent" | "UGStudent" | "Intern"
- `excludeUserId` (required): User ID to exclude (requesting doctor)

**Response**:
```json
{
  "success": true,
  "data": {
    "availableStaff": [
      {
        "userId": 45,
        "fullName": "Dr. Jane Smith",
        "employeeId": "EMP-RAD-001",
        "role": "Radiologist",
        "isAvailable": true
      },
      {
        "userId": 78,
        "fullName": "Dr. Ahmed Khan",
        "employeeId": "EMP-PG-002",
        "role": "PGStudent",
        "isAvailable": false,
        "unavailableReason": "Currently on bio break (ends at 15:30 UTC)"
      }
    ]
  }
}
```

**Backend Logic**:
```csharp
public async Task<ApiResponse<DutyCoverStaffResponseDto>> GetDutyCoverStaffAsync(string category, int excludeUserId)
{
    // 1. Parse category to UserRole enum
    if (!Enum.TryParse<UserRole>(category, true, out var role))
        return ApiResponse<DutyCoverStaffResponseDto>.Fail("Invalid category.");
    
    // 2. Query Users table for ACTUAL staff in that role
    var staff = await _db.Users
        .Where(u => u.Role == role && u.IsActive && u.Id != excludeUserId)
        .Select(u => new { u.Id, u.Name, u.EmployeeId, u.Role })
        .ToListAsync();
    
    // 3. If no staff exist, return EMPTY list (do NOT seed dummy data)
    if (!staff.Any())
    {
        return ApiResponse<DutyCoverStaffResponseDto>.Ok(new DutyCoverStaffResponseDto 
        { 
            AvailableStaff = new List<DutyCoverStaffDto>() 
        });
    }
    
    var now = DateTime.UtcNow;
    var result = new List<DutyCoverStaffDto>();
    
    foreach (var s in staff)
    {
        // 4. Check if on active bio break (BreakEnd IS NULL)
        var activeBreak = await _db.BreakLogs
            .Where(b => b.UserId == s.Id && b.BreakEnd == null)
            .FirstOrDefaultAsync();
        
        // 5. ✅ CORRECTION: Check if in active discussion using active_discussion_assignments table
        // This enforces cross-role uniqueness: User 12 cannot be in Discussion A as FromDoctorId AND Discussion B as ToDoctorId
        var activeAssignment = await _db.ActiveDiscussionAssignments
            .Where(a => a.UserId == s.Id)
            .FirstOrDefaultAsync();
        
        string? unavailableReason = null;
        bool isAvailable = true;
        
        if (activeBreak != null)
        {
            var estimatedEnd = activeBreak.BreakStart?.AddMinutes(activeBreak.DurationMinutes ?? 15) ?? now.AddMinutes(15);
            unavailableReason = $"Currently on bio break (ends at {estimatedEnd:HH:mm} UTC)";
            isAvailable = false;
        }
        else if (activeAssignment != null)
        {
            // Load discussion details for better error message
            var discussion = await _db.ConsultationRequests.FindAsync(activeAssignment.ConsultationRequestId);
            var expectedEnd = discussion?.StartedAt?.AddMinutes(discussion.RequestedDurationMinutes ?? 30);
            var roleDisplay = activeAssignment.Role switch
            {
                "requesting_doctor" => "requesting",
                "consulting_doctor" => "consulting",
                "duty_cover_person" => "covering duties",
                _ => "in discussion"
            };
            unavailableReason = $"Currently {roleDisplay} in discussion (expected end: {expectedEnd:HH:mm} UTC)";
            isAvailable = false;
        }
        
        result.Add(new DutyCoverStaffDto
        {
            UserId = s.Id,
            FullName = s.Name,
            EmployeeId = s.EmployeeId,
            Role = s.Role.ToString(),
            IsAvailable = isAvailable,
            UnavailableReason = unavailableReason
        });
    }
    
    return ApiResponse<DutyCoverStaffResponseDto>.Ok(new DutyCoverStaffResponseDto { AvailableStaff = result });
}
```

**⚠️ CRITICAL**: This endpoint returns ACTUAL database records only. If no PGStudents exist in Users table, return empty array.

---

#### **POST `/api/consultations/send`** (Updated)
**Purpose**: Create expert discussion request with MANDATORY duty-cover person

**Request Body**:
```json
{
  "fromDoctorId": "12",
  "fromDoctorName": "Dr. John Doe",
  "fromRoomId": "room-ct01",
  "fromRoomName": "CT Room 1",
  "toDoctorId": "45",
  "toDoctorName": "Dr. Jane Smith",
  "patientId": 789,
  "tokenNumber": "CT-001",
  "patientName": "Patient ABC",
  "protocol": "CT Head",
  "notes": "Complex fracture case",
  "requestedDurationMinutes": 30,         // NEW REQUIRED (5-60 minutes)
  "dutyCoverPersonId": 78,                // NEW REQUIRED
  "dutyCoverCategory": "PGStudent"        // NEW REQUIRED
}
```

**Validations** (backend revalidation with transaction protection):
1. ✅ `fromDoctorId` exists in `users` table and is active
2. ✅ `toDoctorId` exists in `users` table and is active
3. ✅ `toDoctorId` is NOT on bio break (`BreakLogs WHERE UserId = toDoctorId AND BreakEnd IS NULL`)
4. ✅ `toDoctorId` does NOT have active discussion (all 3 roles checked)
5. ✅ `dutyCoverPersonId` is REQUIRED (not null)
6. ✅ `dutyCoverPersonId` exists in `users` table and is active
7. ✅ `dutyCoverCategory` matches `dutyCoverPersonId` role (verify `Users.Role` matches enum)
8. ✅ `dutyCoverPersonId` is NOT on bio break
9. ✅ `dutyCoverPersonId` does NOT have active discussion (all 3 roles checked)
10. ✅ `dutyCoverPersonId` ≠ `fromDoctorId` (duty-cover person is not requester)
11. ✅ `dutyCoverPersonId` ≠ `toDoctorId` (duty-cover person is not consulting doctor)
12. ✅ `requestedDurationMinutes` is REQUIRED, between 5 and 60
13. ✅ `fromDoctorId` (requesting radiologist) does NOT have active discussion (all 3 roles checked)

**⚠️ CORRECTION 3: Important Note on Request Creation Concurrency**

Pending requests **do NOT reserve users**. The availability checks above are **advisory only** to provide early feedback. It is possible for two pending requests to succeed with overlapping participants:

- **Time T0**: User A creates Request 1 with Doctor 12 as consulting doctor (Pending status) → ✅ Success
- **Time T1**: User B creates Request 2 with Doctor 12 as duty-cover person (Pending status) → ✅ Success
- **Time T2**: Doctor 12 accepts Request 1 (Accepted status) → No assignments created yet
- **Time T3**: Doctor 12 accepts Request 2 (Accepted status) → No assignments created yet
- **Time T4**: User A starts Request 1 → Creates assignments including `(req-1, 12, 'consulting_doctor')` → ✅ Success
- **Time T5**: User B tries to start Request 2 → Tries to insert `(req-2, 12, 'duty_cover_person')` → ❌ **FAILS** with unique constraint violation

**Authoritative Validation**: Only the `/start` endpoint performs authoritative availability validation and atomic assignment acquisition. This is by design to avoid blocking users during the approval workflow (Pending/Accepted statuses).

**Backend Logic** (with transaction and atomic assignment acquisition):
```csharp
public async Task<ApiResponse<ConsultationRequestDto>> SendRequestAsync(ConsultationRequestDto dto)
{
    // ✅ CORRECTION: Use Serializable isolation for race condition protection
    // This prevents phantom reads and ensures atomic assignment acquisition
    await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
    
    try
    {
        // Validation 1: Requesting doctor exists and is active
        if (!int.TryParse(dto.FromDoctorId, out var fromDoctorIdInt))
            return ApiResponse<ConsultationRequestDto>.Fail("Invalid requesting doctor ID.");
        
        var fromDoctor = await _db.Users.FindAsync(fromDoctorIdInt);
        if (fromDoctor == null || !fromDoctor.IsActive)
            return ApiResponse<ConsultationRequestDto>.Fail("Requesting doctor not found or inactive.");
        
        // Validation 2: Consulting doctor exists and is active
        if (!int.TryParse(dto.ToDoctorId, out var toDoctorIdInt))
            return ApiResponse<ConsultationRequestDto>.Fail("Invalid consulting doctor ID.");
        
        var toDoctor = await _db.Users.FindAsync(toDoctorIdInt);
        if (toDoctor == null || !toDoctor.IsActive)
            return ApiResponse<ConsultationRequestDto>.Fail("Consulting doctor not found or inactive.");
        
        // Validation 5: Duty-cover person is REQUIRED
        if (!dto.DutyCoverPersonId.HasValue)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person is required.");
        
        // Validation 6: Duty-cover person exists and is active
        var dutyCoverPerson = await _db.Users.FindAsync(dto.DutyCoverPersonId.Value);
        if (dutyCoverPerson == null || !dutyCoverPerson.IsActive)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person not found or inactive.");
        
        // Validation 7: Duty-cover category matches role
        if (dutyCoverPerson.Role.ToString() != dto.DutyCoverCategory)
            return ApiResponse<ConsultationRequestDto>.Fail($"Duty-cover person role mismatch. Expected {dto.DutyCoverCategory}, found {dutyCoverPerson.Role}.");
        
        // Validation 10: Duty-cover person ≠ requesting doctor
        if (dto.DutyCoverPersonId.Value == fromDoctorIdInt)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person cannot be the same as requesting doctor.");
        
        // Validation 11: Duty-cover person ≠ consulting doctor
        if (dto.DutyCoverPersonId.Value == toDoctorIdInt)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person cannot be the same as consulting doctor.");
        
        // Validation 12: Duration between 5 and 60 minutes
        if (!dto.RequestedDurationMinutes.HasValue || dto.RequestedDurationMinutes.Value < 5 || dto.RequestedDurationMinutes.Value > 60)
            return ApiResponse<ConsultationRequestDto>.Fail("Duration must be between 5 and 60 minutes.");
        
        // ✅ CRITICAL: Check cross-role availability using active_discussion_assignments table
        // This prevents User 12 from being FromDoctorId in Discussion A AND ToDoctorId in Discussion B
        
        // Check requesting doctor availability (single query for all roles)
        var fromDoctorBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == fromDoctorIdInt);
        if (fromDoctorBusy)
            return ApiResponse<ConsultationRequestDto>.Fail("Requesting doctor is currently in another discussion.");
        
        // Check requesting doctor bio break
        var fromDoctorOnBreak = await _db.BreakLogs
            .AnyAsync(b => b.UserId == fromDoctorIdInt && b.BreakEnd == null);
        if (fromDoctorOnBreak)
            return ApiResponse<ConsultationRequestDto>.Fail("Requesting doctor is currently on bio break.");
        
        // Check consulting doctor availability (single query for all roles)
        var toDoctorBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == toDoctorIdInt);
        if (toDoctorBusy)
            return ApiResponse<ConsultationRequestDto>.Fail("Consulting doctor is currently in another discussion.");
        
        // Check consulting doctor bio break
        var toDoctorOnBreak = await _db.BreakLogs
            .AnyAsync(b => b.UserId == toDoctorIdInt && b.BreakEnd == null);
        if (toDoctorOnBreak)
            return ApiResponse<ConsultationRequestDto>.Fail("Consulting doctor is currently on bio break.");
        
        // Check duty-cover person availability (single query for all roles)
        var dutyCoverBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == dto.DutyCoverPersonId.Value);
        if (dutyCoverBusy)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person is currently in another discussion.");
        
        // Check duty-cover person bio break
        var dutyCoverOnBreak = await _db.BreakLogs
            .AnyAsync(b => b.UserId == dto.DutyCoverPersonId.Value && b.BreakEnd == null);
        if (dutyCoverOnBreak)
            return ApiResponse<ConsultationRequestDto>.Fail("Duty-cover person is currently on bio break.");
        
        // Create consultation request (status = Pending, assignments NOT created yet)
        var req = new ConsultationRequest
        {
            Id = $"req-{DateTime.UtcNow.Ticks}",
            Type = dto.Type ?? "expert_discussion",
            FromDoctorId = dto.FromDoctorId,
            FromDoctorName = dto.FromDoctorName,
            FromRoomId = dto.FromRoomId,
            FromRoomName = dto.FromRoomName,
            ToDoctorId = dto.ToDoctorId,
            ToDoctorName = dto.ToDoctorName,
            PatientId = dto.PatientId,
            TokenNumber = dto.TokenNumber,
            PatientName = dto.PatientName,
            Protocol = dto.Protocol,
            Notes = dto.Notes,
            Status = DiscussionStatus.Pending,
            RequestedDurationMinutes = dto.RequestedDurationMinutes.Value,
            DutyCoverPersonId = dto.DutyCoverPersonId.Value,
            DutyCoverCategory = dto.DutyCoverCategory,
            CreatedAt = DateTime.UtcNow,
            TimestampStr = DateTime.UtcNow.ToString("hh:mm tt")
        };

        _db.ConsultationRequests.Add(req);

        _db.AuditLogs.Add(new AuditLog
        {
            Action = "Expert Consultation",
            TargetType = "Token",
            TargetId = dto.TokenNumber,
            PerformedBy = dto.FromDoctorName,
            PerformedByRole = "Radiologist",
            DetailsJson = $"Consultation requested with {dto.ToDoctorName}, duty-cover: {dutyCoverPerson.Name} ({dto.DutyCoverCategory}), duration: {dto.RequestedDurationMinutes} min. Notes: {dto.Notes}",
            Timestamp = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        
        // ✅ NOTE: Active assignments are NOT created during request creation
        // They are only created when discussion transitions to InConsultation (via /start endpoint)
        // This prevents blocking users during Pending/Accepted statuses
        
        await transaction.CommitAsync();
        
        return ApiResponse<ConsultationRequestDto>.Ok(MapToDto(req), "Consultation request sent.");
    }
    catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "40001")
    {
        // ✅ CORRECTION 3: Handle PostgreSQL serialization failures (SQLSTATE 40001)
        // This occurs when two Serializable transactions conflict
        await transaction.RollbackAsync();
        _logger.LogWarning(pgEx, "Serialization failure in SendRequestAsync for requesting doctor {FromDoctorId}", dto.FromDoctorId);
        return ApiResponse<ConsultationRequestDto>.Fail("A conflicting operation occurred. Please try again.");
    }
    catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
    {
        // ✅ CORRECTION 3: Handle unique constraint violations (SQLSTATE 23505)
        // Inspect actual constraint name from PostgreSQL exception metadata
        // Note: PostgreSQL folds unquoted identifiers to lowercase
        await transaction.RollbackAsync();
        
        var constraintName = pgEx.ConstraintName ?? "";
        // Match lowercase constraint name due to PostgreSQL identifier folding
        if (constraintName.Equals("uq_activediscussionassignments_userid", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning(pgEx, "Unique constraint violation on user_id in SendRequestAsync");
            return ApiResponse<ConsultationRequestDto>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
        }
        
        _logger.LogError(pgEx, "Unexpected unique constraint violation in SendRequestAsync: {ConstraintName}", constraintName);
        return ApiResponse<ConsultationRequestDto>.Fail("A database constraint was violated. Please contact support.");
    }
    catch (Exception ex)
    {
        await transaction.RollbackAsync();
        _logger.LogError(ex, "Unexpected error in SendRequestAsync");
        throw;
    }
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "id": "req-1738176000000",
    "status": "pending",
    "createdAt": "2025-01-29T14:00:00Z"
  },
  "message": "Consultation request sent successfully."
}
```

---

#### **POST `/api/consultations/{requestId}/start`**
**Purpose**: Start a discussion (transition: `Accepted` → `InConsultation`)

**Authorization**: Only `ToDoctorId` (consulting doctor) can start

**Request Body**:
```json
{} 
```
_(Duration already saved when request created, no need to pass again)_

**Response**:
```json
{
  "success": true,
  "data": {
    "requestId": "req-1738176000000",
    "status": "in_consultation",
    "startedAt": "2025-01-29T14:30:00Z",
    "expectedEndAt": "2025-01-29T15:00:00Z",
    "requestedDurationMinutes": 30,
    "actualDurationMinutes": 0,
    "minutesRemaining": 30
  }
}
```

**Backend Logic**:
```csharp
public async Task<ApiResponse<DiscussionTimingDto>> StartDiscussionAsync(string requestId, int consultingDoctorId)
{
    // ✅ CORRECTION: Use Serializable isolation for race condition protection during assignment acquisition
    await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
    
    try
    {
        var request = await _db.ConsultationRequests.FindAsync(requestId);
        if (request == null) 
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Request not found.");
        }
        
        // Authorization: only consulting doctor can start
        if (request.ToDoctorId != consultingDoctorId.ToString())
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Only the consulting doctor can start this discussion.");
        }
        
        // Status validation
        if (request.Status != DiscussionStatus.Accepted)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Discussion must be in Accepted status to start.");
        }
        
        // Parse all user IDs
        if (!int.TryParse(request.FromDoctorId, out var fromDoctorIdInt))
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Invalid requesting doctor ID.");
        }
        
        if (!int.TryParse(request.ToDoctorId, out var toDoctorIdInt))
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Invalid consulting doctor ID.");
        }
        
        if (!request.DutyCoverPersonId.HasValue)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Duty-cover person is required.");
        }
        
        // ✅ CRITICAL: Check cross-role availability before acquiring assignments
        // This prevents User 12 from being FromDoctorId in Discussion A AND ToDoctorId in Discussion B
        
        var requestingDoctorBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == fromDoctorIdInt);
        if (requestingDoctorBusy)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Requesting doctor is currently in another discussion.");
        }
        
        var consultingDoctorBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == consultingDoctorId);
        if (consultingDoctorBusy)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("You already have an active discussion.");
        }
        
        var dutyCoverBusy = await _db.ActiveDiscussionAssignments
            .AnyAsync(a => a.UserId == request.DutyCoverPersonId.Value);
        if (dutyCoverBusy)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Duty-cover person is currently in another discussion.");
        }
        
        var now = DateTime.UtcNow;
        
        // Update discussion status and timing
        request.Status = DiscussionStatus.InConsultation;
        request.StartedAt = now;
        request.UpdatedAt = now;
        
        // ✅ CRITICAL: Atomically acquire active assignments for all 3 roles
        // The unique constraint on user_id will prevent race conditions
        var assignments = new[]
        {
            new ActiveDiscussionAssignment
            {
                ConsultationRequestId = request.Id,
                UserId = fromDoctorIdInt,
                Role = "requesting_doctor",
                AssignedAt = now
            },
            new ActiveDiscussionAssignment
            {
                ConsultationRequestId = request.Id,
                UserId = toDoctorIdInt,
                Role = "consulting_doctor",
                AssignedAt = now
            },
            new ActiveDiscussionAssignment
            {
                ConsultationRequestId = request.Id,
                UserId = request.DutyCoverPersonId.Value,
                Role = "duty_cover_person",
                AssignedAt = now
            }
        };
        
        _db.ActiveDiscussionAssignments.AddRange(assignments);
        
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();
        
        var expectedEnd = now.AddMinutes(request.RequestedDurationMinutes ?? 30);
        
        _logger.LogInformation(
            "Discussion {RequestId} started: Requesting={FromDoctorId}, Consulting={ToDoctorId}, DutyCover={DutyCoverPersonId}",
            request.Id, fromDoctorIdInt, toDoctorIdInt, request.DutyCoverPersonId.Value);
        
        return ApiResponse<DiscussionTimingDto>.Ok(new DiscussionTimingDto
        {
            RequestId = request.Id,
            Status = "in_consultation",
            StartedAt = now,
            ExpectedEndAt = expectedEnd,
            RequestedDurationMinutes = request.RequestedDurationMinutes ?? 30,
            ActualDurationMinutes = 0,
            MinutesRemaining = (int)(expectedEnd - now).TotalMinutes
        });
    }
    catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "40001")
    {
        // ✅ CORRECTION 3: Handle PostgreSQL serialization failures (SQLSTATE 40001)
        await transaction.RollbackAsync();
        _logger.LogWarning(pgEx, "Serialization failure in StartDiscussionAsync for request {RequestId}", requestId);
        return ApiResponse<DiscussionTimingDto>.Fail("A conflicting operation occurred. Please try again.");
    }
    catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
    {
        // ✅ CORRECTION 3: Handle unique constraint violations (SQLSTATE 23505)
        // Inspect actual constraint name from PostgreSQL exception metadata
        // PostgreSQL folds unquoted identifiers to lowercase, so constraint name will be lowercase
        await transaction.RollbackAsync();
        
        var constraintName = pgEx.ConstraintName ?? "";
        if (constraintName.Equals("uq_activediscussionassignments_userid", StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning(pgEx, "Unique constraint violation on user_id in StartDiscussionAsync for request {RequestId}", requestId);
            return ApiResponse<DiscussionTimingDto>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
        }
        
        _logger.LogError(pgEx, "Unexpected unique constraint violation in StartDiscussionAsync: {ConstraintName}", constraintName);
        return ApiResponse<DiscussionTimingDto>.Fail("A database constraint was violated. Please contact support.");
    }
    catch (Exception ex)
    {
        await transaction.RollbackAsync();
        _logger.LogError(ex, "Unexpected error in StartDiscussionAsync for request {RequestId}", requestId);
        throw;
    }
}
```

---

#### **POST `/api/consultations/{requestId}/end`**
**Purpose**: Manually end a discussion (transition: `InConsultation` → `Completed`)

**Authorization**: Either consulting doctor (`ToDoctorId`) OR duty-cover person (`DutyCoverPersonId`) can end

**Response**:
```json
{
  "success": true,
  "data": {
    "requestId": "req-1738176000000",
    "status": "completed",
    "startedAt": "2025-01-29T14:30:00Z",
    "endedAt": "2025-01-29T14:55:00Z",
    "requestedDurationMinutes": 30,
    "actualDurationMinutes": 25,
    "minutesRemaining": 0
  }
}
```

**Backend Logic**:
```csharp
public async Task<ApiResponse<DiscussionTimingDto>> EndDiscussionAsync(string requestId, ClaimsPrincipal currentUser)
{
    // ✅ CORRECTION 4: Derive user ID from authenticated server-side claims
    // Never trust frontend-supplied user ID for authorization
    if (!int.TryParse(currentUser.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return ApiResponse<DiscussionTimingDto>.Fail("User not authenticated.");
    }
    
    await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
    
    try
    {
        var request = await _db.ConsultationRequests.FindAsync(requestId);
        if (request == null)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Request not found.");
        }
        
        // ✅ CORRECTION 4: Authorization check using server-side user ID
        // Only consulting doctor OR duty-cover person can end
        if (!int.TryParse(request.ToDoctorId, out var toDoctorIdInt))
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Invalid consulting doctor ID.");
        }
        
        bool isConsultingDoctor = toDoctorIdInt == userId;
        bool isDutyCoverPerson = request.DutyCoverPersonId == userId;
        if (!isConsultingDoctor && !isDutyCoverPerson)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("You are not authorized to end this discussion.");
        }
        
        if (!request.StartedAt.HasValue)
        {
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Discussion start time not found.");
        }
        
        var now = DateTime.UtcNow;
        
        // ✅ CORRECTION 1: Conditional database update ensures only one request succeeds
        // This replaces in-memory status check with atomic database operation
        var affectedRows = await _db.ConsultationRequests
            .Where(r => 
                r.Id == requestId && 
                r.Status == DiscussionStatus.InConsultation)  // ✅ Conditional: only update if still InConsultation
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(r => r.Status, DiscussionStatus.Completed)
                .SetProperty(r => r.EndedAt, now)
                .SetProperty(r => r.UpdatedAt, now));
        
        if (affectedRows == 0)
        {
            // Discussion was already completed by another concurrent request
            await transaction.RollbackAsync();
            return ApiResponse<DiscussionTimingDto>.Fail("Discussion has already been ended.");
        }
        
        // ✅ CORRECTION 1: Only the request that successfully transitioned status may delete assignments
        // This executes ONLY if the conditional update above succeeded
        await _db.ActiveDiscussionAssignments
            .Where(a => a.ConsultationRequestId == requestId)
            .ExecuteDeleteAsync();
        
        // Commit both operations atomically
        await transaction.CommitAsync();
        
        var actualMinutes = (int)(now - request.StartedAt.Value).TotalMinutes;
        
        _logger.LogInformation(
            "Discussion {RequestId} manually ended by user {UserId} (role: {Role}), duration: {ActualMinutes} min",
            requestId, userId, isConsultingDoctor ? "consulting_doctor" : "duty_cover_person", actualMinutes);
        
        return ApiResponse<DiscussionTimingDto>.Ok(new DiscussionTimingDto
        {
            RequestId = request.Id,
            Status = "completed",
            StartedAt = request.StartedAt.Value,
            EndedAt = now,
            RequestedDurationMinutes = request.RequestedDurationMinutes ?? 30,
            ActualDurationMinutes = actualMinutes,
            MinutesRemaining = 0
        });
    }
    catch (Exception ex)
    {
        await transaction.RollbackAsync();
        _logger.LogError(ex, "Error ending discussion {RequestId}", requestId);
        throw;
    }
}
```

---

#### **GET `/api/consultations/active`**
**Purpose**: Check if a user has an active discussion (blocks requesting, consulting, OR duty-cover person)

**Query Parameters**:
- `userId` (required): User ID to check

**Response**:
```json
{
  "success": true,
  "data": {
    "hasActiveDiscussion": true,
    "activeDiscussion": {
      "requestId": "req-1738176000000",
      "patientName": "Patient ABC",
      "tokenNumber": "CT-001",
      "role": "consulting_doctor",
      "startedAt": "2025-01-29T14:30:00Z",
      "expectedEndAt": "2025-01-29T15:00:00Z",
      "requestedDurationMinutes": 30,
      "elapsedMinutes": 15,
      "minutesRemaining": 15
    }
  }
}
```

**Backend Logic**:
```csharp
public async Task<ApiResponse<ActiveDiscussionResponseDto>> GetActiveDiscussionAsync(int userId)
{
    // ✅ CORRECTION: Query active_discussion_assignments table for cross-role check
    // This finds active discussions where user is in ANY role (requesting, consulting, or duty-cover)
    var activeAssignment = await _db.ActiveDiscussionAssignments
        .Where(a => a.UserId == userId)
        .Include(a => a.ConsultationRequest)
        .FirstOrDefaultAsync();
    
    if (activeAssignment == null)
    {
        return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto 
        { 
            HasActiveDiscussion = false 
        });
    }
    
    var discussion = activeAssignment.ConsultationRequest;
    
    if (!discussion.StartedAt.HasValue)
    {
        // Discussion accepted but not started yet - should not happen, but handle gracefully
        return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto 
        { 
            HasActiveDiscussion = false 
        });
    }
    
    var now = DateTime.UtcNow;
    var expectedEnd = discussion.StartedAt.Value.AddMinutes(discussion.RequestedDurationMinutes ?? 30);
    var elapsedMinutes = (int)(now - discussion.StartedAt.Value).TotalMinutes;
    var remainingMinutes = Math.Max(0, (int)(expectedEnd - now).TotalMinutes);
    
    return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto
    {
        HasActiveDiscussion = true,
        ActiveDiscussion = new ActiveDiscussionDto
        {
            RequestId = discussion.Id,
            PatientName = discussion.PatientName,
            TokenNumber = discussion.TokenNumber,
            Role = activeAssignment.Role,  // "requesting_doctor", "consulting_doctor", or "duty_cover_person"
            StartedAt = discussion.StartedAt.Value,
            ExpectedEndAt = expectedEnd,
            RequestedDurationMinutes = discussion.RequestedDurationMinutes ?? 30,
            ElapsedMinutes = elapsedMinutes,
            MinutesRemaining = remainingMinutes
        }
    });
}
```

---

### 2. Automatic Discussion Completion (Concurrency-Safe with Atomic Assignment Release)

**File**: `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs`

```csharp
public class ExpertDiscussionExpirationService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ExpertDiscussionExpirationService> _logger;

    public ExpertDiscussionExpirationService(
        IServiceProvider serviceProvider,
        ILogger<ExpertDiscussionExpirationService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Expert Discussion Expiration Service started.");
        
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await AutoCompleteExpiredDiscussionsAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in Expert Discussion Expiration Service");
            }
            
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
        
        _logger.LogInformation("Expert Discussion Expiration Service stopped.");
    }

    private async Task AutoCompleteExpiredDiscussionsAsync()
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();
        
        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
        
        try
        {
            var now = DateTime.UtcNow;
            
            // ✅ CORRECTION 2: Use ExecuteUpdate with conditional WHERE to identify successfully completed IDs
            // EF Core 7+ with ExecuteUpdate returns affected row count but not specific IDs
            // Solution: Use FromSqlRaw with PostgreSQL UPDATE ... RETURNING for atomic ID capture
            
            var completedIds = await db.Database
                .SqlQueryRaw<string>(@"
                    UPDATE consultation_requests
                    SET status = 'completed',
                        ended_at = @p0,
                        updated_at = @p0
                    WHERE status = 'in_consultation'
                      AND started_at IS NOT NULL
                      AND requested_duration_minutes IS NOT NULL
                      AND ended_at IS NULL
                      AND (started_at + (requested_duration_minutes || ' minutes')::INTERVAL) <= @p0
                    RETURNING id",
                    now)
                .ToListAsync();
            
            if (!completedIds.Any())
            {
                await transaction.RollbackAsync();
                return;
            }
            
            // ✅ CORRECTION 2: Delete assignments ONLY for the exact IDs successfully completed above
            // This prevents orphaned assignments if concurrent manual end completed some discussions
            var deletedAssignments = await db.ActiveDiscussionAssignments
                .Where(a => completedIds.Contains(a.ConsultationRequestId))
                .ExecuteDeleteAsync();
            
            // Commit both operations atomically
            await transaction.CommitAsync();
            
            _logger.LogInformation(
                "Auto-completed {DiscussionCount} expired discussions at {Timestamp}, released {AssignmentCount} assignments. IDs: {CompletedIds}",
                completedIds.Count, now, deletedAssignments, string.Join(", ", completedIds));
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Error auto-completing expired discussions, transaction rolled back");
        }
    }
}
```

**Registration** (`Program.cs`):
```csharp
builder.Services.AddHostedService<ExpertDiscussionExpirationService>();
```

**Key Requirements**:
- ✅ Uses **PostgreSQL `UPDATE ... RETURNING`** to atomically capture IDs of successfully completed discussions
- ✅ Deletes assignments **only for exact IDs returned** by the conditional update
- ✅ Single transaction wraps both UPDATE and DELETE
- ✅ Concurrent manual end cannot cause orphaned assignments (only discussions actually completed by UPDATE have assignments deleted)
- ✅ Idempotent: If manual end completes first, UPDATE returns empty list and DELETE executes with empty list (deletes nothing)
- ✅ Works with multiple backend instances: each UPDATE gets disjoint set of IDs due to conditional WHERE

---

## Frontend Implementation

### 1. Enable Expert Discussion Feature

**File**: `frontend-angular/src/app/features/investigation-room/investigation-room.component.html`

**Line 103** (change):
```html
<!-- BEFORE -->
<app-break-modal [expertDiscussionDisabled]="true"></app-break-modal>

<!-- AFTER -->
<app-break-modal [expertDiscussionDisabled]="expertDiscussionDisabled"></app-break-modal>
```

**✅ CORRECTION 5: Verified Actual Component Property**

The component already has a getter named `expertDiscussionDisabled` (lines 723-726 in `.ts` file):
```typescript
get expertDiscussionDisabled(): boolean {
  return this.hasPendingOutgoingDiscussion || this.hasActiveDiscussion;
}
```

**No additional changes needed** — computed property already exists and uses correct logic.

---

### 2. Replace Supabase RPC Calls

**File**: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.ts`

#### **Replace `get_available_expert_specialists` RPC**
```typescript
// BEFORE (Supabase RPC)
const { data, error } = await this.supabase.rpc('get_available_expert_specialists', {
  p_requesting_doctor_id: this.effectiveDoctorDbId
});

// AFTER (.NET API)
loadAvailableDoctors() {
  // Load consulting doctors (Radiologists only)
  this.http.get<any>(`/api/users/duty-cover`, {
    params: {
      category: 'Radiologist',
      excludeUserId: this.effectiveDoctorDbId.toString()
    }
  }).subscribe({
    next: (response) => {
      // Filter only available doctors for consulting (unavailable shown for duty-cover selection)
      this.availableDoctors = response.data.availableStaff.filter((s: any) => s.isAvailable);
    },
    error: (error) => {
      console.error('Failed to load doctors:', error);
      this.availableDoctors = [];
    }
  });
}

loadDutyCoverStaff(category: string) {
  if (!category) {
    this.dutyCoverStaff = [];
    return;
  }
  
  this.http.get<any>(`/api/users/duty-cover`, {
    params: {
      category: category,
      excludeUserId: this.effectiveDoctorDbId.toString()
    }
  }).subscribe({
    next: (response) => {
      // Show ALL staff (available + unavailable with reasons)
      this.dutyCoverStaff = response.data.availableStaff;
    },
    error: (error) => {
      console.error('Failed to load duty-cover staff:', error);
      this.dutyCoverStaff = [];
    }
  });
}
```

#### **Replace `create_expert_discussion_request` RPC**
```typescript
// BEFORE (Supabase RPC)
const { error } = await this.supabase.client.rpc('create_expert_discussion_request', {
  p_from_doctor_id: this.effectiveDoctorDbId,
  p_to_doctor_id: Number(this.targetDoctorId),
  p_from_room_id: this.selectedRoom.id,
  p_token_id: tokenId,
  p_patient_id: patientId,
  p_notes: this.clinicalNotes ? this.clinicalNotes.trim() : null
});

// AFTER (.NET API)
sendExpertDiscussionRequest() {
  // ✅ VALIDATION: Duty-cover person is REQUIRED
  if (!this.selectedDutyCoverPersonId) {
    this.toast.emit('Please select a duty-cover person to handle your duties during the discussion.');
    return;
  }
  
  const selectedDoctor = this.availableDoctors.find(d => d.userId === Number(this.targetDoctorId));
  const selectedDutyCover = this.dutyCoverStaff.find(s => s.userId === Number(this.selectedDutyCoverPersonId));
  
  const payload = {
    fromDoctorId: this.effectiveDoctorDbId.toString(),
    fromDoctorName: this.loggedInUser?.name || 'Doctor',
    fromRoomId: this.selectedRoom.id,
    fromRoomName: this.selectedRoom.name,
    toDoctorId: this.targetDoctorId,
    toDoctorName: selectedDoctor?.fullName || 'Specialist',
    patientId: this.activeToken?.patient_id || 0,
    tokenNumber: this.activeToken?.token_number || '',
    patientName: this.activeToken?.patient_name || 'Patient',
    protocol: this.activeToken?.protocol || 'Radiology Scan',
    notes: this.clinicalNotes?.trim() || '',
    requestedDurationMinutes: this.requestedDurationMinutes,  // ✅ INCLUDED IN /send REQUEST
    dutyCoverPersonId: Number(this.selectedDutyCoverPersonId),
    dutyCoverCategory: this.selectedDutyCoverCategory
  };

  this.http.post<any>('/api/consultations/send', payload).subscribe({
    next: (response) => {
      const targetName = selectedDoctor?.fullName || 'specialist';
      this.toast.emit(`Expert discussion request sent to ${targetName}.`);
      
      window.dispatchEvent(new CustomEvent('rms_expert_discussion_updated'));
      this.discussionRequestSent.emit();
      this.handleClose();
    },
    error: (error) => {
      console.error('Failed to send request:', error);
      this.toast.emit(error.error?.message || 'Failed to send discussion request.');
    }
  });
}
```

---

### 3. Add Duty-Cover UI Components

**File**: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.html`

**Add after consulting doctor selection** (around line 60):
```html
<!-- Consulting Doctor Selection -->
<div class="form-group">
  <label>Select Expert Radiologist*</label>
  <select [(ngModel)]="targetDoctorId" class="form-control" required>
    <option value="">Choose a radiologist...</option>
    <option *ngFor="let doc of availableDoctors" [value]="doc.userId">
      {{ doc.fullName }} ({{ doc.employeeId }})
    </option>
  </select>
  <small class="form-text text-muted" *ngIf="availableDoctors.length === 0">
    No radiologists available for consultation at this time.
  </small>
</div>

<!-- NEW: Discussion Duration (BEFORE duty-cover selection for logical flow) -->
<div class="form-group">
  <label>Expected Duration (minutes)*</label>
  <input type="number" 
         [(ngModel)]="requestedDurationMinutes" 
         class="form-control" 
         min="5" 
         max="60" 
         value="30"
         required>
  <small class="form-text text-muted">Between 5 and 60 minutes</small>
</div>

<!-- NEW: Duty-Cover Category Selection (REQUIRED) -->
<div class="form-group">
  <label>Duty-Cover Category*</label>
  <select [(ngModel)]="selectedDutyCoverCategory" 
          (change)="loadDutyCoverStaff($event.target.value)"
          class="form-control"
          required>
    <option value="">Select who will cover your duties...</option>
    <option value="Radiologist">Radiologist</option>
    <option value="PGStudent">PG Student</option>
    <option value="UGStudent">UG Student</option>
    <option value="Intern">Intern</option>
  </select>
  <small class="form-text text-muted">
    Required: someone must cover your patient duties during the discussion.
  </small>
</div>

<!-- NEW: Duty-Cover Person Selection (REQUIRED) -->
<div class="form-group" *ngIf="selectedDutyCoverCategory">
  <label>Select Duty-Cover Person*</label>
  <select [(ngModel)]="selectedDutyCoverPersonId" class="form-control" required>
    <option value="">Choose a person...</option>
    <option *ngFor="let staff of dutyCoverStaff" 
            [value]="staff.userId"
            [disabled]="!staff.isAvailable">
      {{ staff.fullName }} ({{ staff.employeeId }})
      <span *ngIf="!staff.isAvailable"> — {{ staff.unavailableReason }}</span>
    </option>
  </select>
  <small class="form-text text-muted" *ngIf="dutyCoverStaff.length === 0">
    No staff available in this category. Try another category.
  </small>
</div>

<!-- Clinical Notes -->
<div class="form-group">
  <label>Clinical Notes (Optional)</label>
  <textarea [(ngModel)]="clinicalNotes" 
            class="form-control" 
            rows="3" 
            placeholder="Describe the case requiring expert consultation..."></textarea>
</div>
```

---

### 4. Display Active Discussion Status

**File**: `frontend-angular/src/app/features/investigation-room/investigation-room.component.html`

**Add banner in header** (show when radiologist has active discussion):

```html
<!-- Active Discussion Banner -->
<div class="active-discussion-banner" *ngIf="activeDiscussion">
  <div class="banner-content">
    <i class="fas fa-comments"></i>
    <span class="discussion-info">
      <strong>{{ activeDiscussion.role === 'consulting_doctor' ? 'Consulting' : activeDiscussion.role === 'requesting_doctor' ? 'Requested discussion' : 'Covering duties' }}</strong>
      for {{ activeDiscussion.patientName }} ({{ activeDiscussion.tokenNumber }})
    </span>
    <span class="time-info">
      {{ activeDiscussion.elapsedMinutes }} / {{ activeDiscussion.requestedDurationMinutes }} min
      <span class="time-remaining">({{ activeDiscussion.minutesRemaining }} min left)</span>
    </span>
  </div>
  <button (click)="endDiscussion()" 
          class="btn btn-sm btn-success"
          *ngIf="activeDiscussion.role !== 'requesting_doctor'">
    End Discussion
  </button>
</div>
```

**Load on component init** (`investigation-room.component.ts`):
```typescript
ngOnInit() {
  this.checkActiveDiscussion();
  this.startActiveDiscussionPolling();  // Poll every 60 seconds
  // ... existing init logic
}

checkActiveDiscussion() {
  if (!this.effectiveDoctorDbId) return;
  
  this.http.get<any>(`/api/consultations/active`, {
    params: { userId: this.effectiveDoctorDbId.toString() }
  }).subscribe({
    next: (response) => {
      if (response.data.hasActiveDiscussion) {
        this.activeDiscussion = response.data.activeDiscussion;
      } else {
        this.activeDiscussion = null;
      }
    },
    error: (error) => {
      console.error('Failed to check active discussion:', error);
    }
  });
}

startActiveDiscussionPolling() {
  setInterval(() => {
    this.checkActiveDiscussion();
  }, 60000); // Poll every 60 seconds
}

endDiscussion() {
  if (!this.activeDiscussion) return;
  
  this.http.post<any>(`/api/consultations/${this.activeDiscussion.requestId}/end`, {}).subscribe({
    next: () => {
      this.activeDiscussion = null;
      this.showToast('Discussion ended successfully');
    },
    error: (error) => {
      console.error('Failed to end discussion:', error);
      this.showToast('Failed to end discussion: ' + (error.error?.message || 'Unknown error'));
    }
  });
}

ngOnDestroy() {
  // Clean up polling interval
}
```

**⚠️ IMPORTANT**: Frontend does NOT calculate timing using `Date.now()`. All timing (elapsed, remaining, expected end) comes from backend.

---

## Testing Checklist

### Backend Tests (Availability & Validation)
- [ ] 1. GET `/api/users/duty-cover?category=Radiologist&excludeUserId=1` returns ACTUAL radiologists from database
- [ ] 2. GET `/api/users/duty-cover?category=PGStudent&excludeUserId=1` returns EMPTY array if no PG students exist (no dummy data)
- [ ] 3. POST `/api/consultations/send` succeeds with valid consulting doctor + duty-cover person + duration
- [ ] 4. POST `/api/consultations/send` FAILS if consulting doctor on bio break (`BreakLogs WHERE UserId = toDoctorId AND BreakEnd IS NULL`)
- [ ] 5. POST `/api/consultations/send` FAILS if consulting doctor in active discussion (checks all 3 roles)
- [ ] 6. POST `/api/consultations/send` FAILS if duty-cover person on bio break
- [ ] 7. POST `/api/consultations/send` FAILS if duty-cover person in active discussion (checks all 3 roles)
- [ ] 8. POST `/api/consultations/send` FAILS if `dutyCoverPersonId` not provided (required validation)
- [ ] 9. POST `/api/consultations/send` FAILS if `dutyCoverPersonId` = `fromDoctorId` (same as requester)
- [ ] 10. POST `/api/consultations/send` FAILS if `dutyCoverPersonId` = `toDoctorId` (same as consulting doctor)
- [ ] 11. POST `/api/consultations/send` FAILS if `dutyCoverCategory` does not match `Users.Role` of `dutyCoverPersonId`
- [ ] 12. POST `/api/consultations/send` FAILS if `requestedDurationMinutes` not provided or outside 5-60 range
- [ ] 13. POST `/api/consultations/send` FAILS if requesting radiologist on bio break
- [ ] 14. POST `/api/consultations/send` FAILS if requesting radiologist in active discussion (checks all 3 roles)

### Backend Tests (Discussion Lifecycle)
- [ ] 15. POST `/api/consultations/{requestId}/start` succeeds for consulting doctor, sets `StartedAt`, status → `InConsultation`
- [ ] 16. POST `/api/consultations/{requestId}/start` FAILS if requester tries to start (not authorized)
- [ ] 17. POST `/api/consultations/{requestId}/start` FAILS if consulting doctor already in another active discussion (checks all 3 roles)
- [ ] 18. POST `/api/consultations/{requestId}/start` FAILS if duty-cover person already in another active discussion (checks all 3 roles)
- [ ] 19. POST `/api/consultations/{requestId}/start` FAILS if requesting radiologist already in another active discussion (checks all 3 roles)
- [ ] 20. POST `/api/consultations/{requestId}/end` succeeds for consulting doctor, sets `EndedAt`, status → `Completed`
- [ ] 21. POST `/api/consultations/{requestId}/end` succeeds for duty-cover person
- [ ] 22. POST `/api/consultations/{requestId}/end` FAILS for requester (not authorized unless also duty-cover)
- [ ] 23. GET `/api/consultations/active?userId={requesting}` returns active discussion when user is REQUESTER
- [ ] 24. GET `/api/consultations/active?userId={consulting}` returns active discussion when user is CONSULTING doctor
- [ ] 25. GET `/api/consultations/active?userId={dutyCover}` returns active discussion when user is DUTY-COVER person
- [ ] 26. Hosted service auto-completes discussion after `StartedAt + RequestedDurationMinutes` expires
- [ ] 27. Run 2 backend instances simultaneously, start 10 expired discussions, verify exactly 10 total completions (atomic SQL test)
- [ ] 28. Restart backend mid-discussion, verify discussion auto-completes after restart (persistence test)
- [ ] 29. All `timestamptz` fields stored correctly, `StartedAt`/`EndedAt`/`ExpectedEndAt` calculations UTC-consistent

### Backend Tests (Race Conditions & Concurrency)
- [ ] 30. **Simultaneous request creation with overlap**: Two users simultaneously send pending requests with User 12 in different roles → Both succeed (pending requests do NOT reserve users)
- [ ] 31. **Request creation does not block**: User A creates Request 1 with Doctor 12 as consulting doctor (Pending) → User B creates Request 2 with Doctor 12 as duty-cover (Pending) → Both succeed, no unique constraint violation
- [ ] 32. **Authoritative validation at start**: Request 1 (Doctor 12 as consulting) and Request 2 (Doctor 12 as duty-cover) both Accepted → User A starts Request 1 first → User B tries to start Request 2 → Fails with unique constraint violation `UQ_ActiveDiscussionAssignments_UserId`
- [ ] 33. **Simultaneous start with overlap**: Two consulting doctors simultaneously start their accepted discussions involving the same user in different roles → First commit succeeds, second fails with SQLSTATE 23505
- [ ] 34. **Race in availability check**: User A checks availability, sees Doctor X available, waits 5 seconds. Meanwhile, User B starts discussion with Doctor X. User A tries to start → Fails with unique constraint violation
- [ ] 35. **Cross-role uniqueness**: Discussion A has User 12 as FromDoctorId (requesting, active). Try to start Discussion B with User 12 as ToDoctorId (consulting) → Blocked by `UQ_ActiveDiscussionAssignments_UserId` constraint
- [ ] 36. **Cross-role uniqueness 2**: Discussion A has User 12 as ToDoctorId (consulting, active). Try to start Discussion B with User 12 as DutyCoverPersonId → Blocked
- [ ] 37. **Cross-role uniqueness 3**: Discussion A has User 12 as DutyCoverPersonId (active). Try to start Discussion B with User 12 as FromDoctorId → Blocked
- [ ] 38. **Serialization failure handling**: Two transactions with Serializable isolation conflict → Both catch SQLSTATE 40001, return "A conflicting operation occurred. Please try again."
- [ ] 39. **Assignment acquisition atomicity**: Start discussion inserts 3 assignments (requesting, consulting, duty-cover) → All 3 succeed or all 3 fail (transaction rollback on constraint violation)
- [ ] 40. **Concurrent manual end**: Two users (consulting doctor and duty-cover person) simultaneously try to end same discussion → First succeeds, second gets "Discussion has already been ended"
- [ ] 41. **Manual end transaction atomicity**: Manual end wraps status update and assignment deletion in transaction → If assignment deletion fails, status remains InConsultation (rollback)
- [ ] 42. **Auto-complete transaction atomicity**: Hosted service wraps status update and assignment deletion in transaction → If either fails, rollback ensures consistent state
- [ ] 43. **Concurrent manual and auto-complete**: Manual end and hosted service both try to complete same discussion simultaneously → Rechecked WHERE clause in UPDATE prevents duplicate completion, only one succeeds
- [ ] 44. **Orphaned assignment prevention**: Delete consultation_request → CASCADE deletes associated active_discussion_assignments automatically
- [ ] 45. **Exception metadata inspection**: SQLSTATE 23505 exception → Backend inspects `pgEx.ConstraintName` (not InnerException.Message) to identify specific constraint violation

### Frontend Tests
- [ ] 43. Expert Discussion card enabled when patient in Investigation status (remove hardcoded `true`)
- [ ] 44. Consulting doctor dropdown shows only AVAILABLE radiologists (filtered)
- [ ] 45. Duty-cover category dropdown shows 4 options (Radiologist, PGStudent, UGStudent, Intern)
- [ ] 46. Duty-cover person dropdown populated when category selected
- [ ] 47. Duty-cover person dropdown shows unavailable staff with role-specific reason (e.g., "Currently consulting in discussion (expected end: 15:30 UTC)")
- [ ] 48. Duration input validates 5-60 minutes
- [ ] 49. Send request button DISABLED until all required fields filled (consulting doctor, duration, duty-cover category, duty-cover person)
- [ ] 50. Send request succeeds with valid data, toast shows success message
- [ ] 51. Send request fails if backend validation fails (e.g., duty-cover person became unavailable), toast shows error
- [ ] 52. Active discussion banner shows correct role ("Consulting" / "Requested discussion" / "Covering duties")
- [ ] 53. Active discussion banner shows correct elapsed/remaining time (from backend, NOT calculated in frontend)
- [ ] 54. End discussion button visible for consulting doctor and duty-cover person, hidden for requester
- [ ] 55. End discussion succeeds, banner disappears

### Preservation Tests (Zero Changes to Existing Features)
- [ ] 56. Bio Break: Start bio break, verify room status changes to maintenance, `BreakLogs` record created
- [ ] 57. Bio Break: End bio break, verify room status restored, `BreakLogs.BreakEnd` set
- [ ] 58. Bio Break: Patient wait time adjustment works (existing `TokenBreakAdjustments` logic unchanged)
- [ ] 59. Call Patient: Call next patient, verify status → Called
- [ ] 60. Start Scan: Start scan, verify status → Active
- [ ] 61. Complete Scan: Complete scan, verify status → Completed
- [ ] 62. No Show: Mark no show, verify status → NoShow
- [ ] 63. Queue Reordering: Reorder patients, verify order persists
- [ ] 64. Priority Changes: Change priority P2 → P1, verify `PriorityChanges` audit log
- [ ] 65. Admin Dashboard: Verify metrics unchanged (patients today, active rooms, emergency cases)
- [ ] 66. HOD Dashboard: Verify work logs, audit logs display correctly
- [ ] 43. Call Patient: Call next patient, verify status → Called
- [ ] 44. Start Scan: Start scan, verify status → Active
- [ ] 45. Complete Scan: Complete scan, verify status → Completed
- [ ] 46. No Show: Mark no show, verify status → NoShow
- [ ] 47. Queue Reordering: Reorder patients, verify order persists
- [ ] 48. Priority Changes: Change priority P2 → P1, verify `PriorityChanges` audit log
- [ ] 49. Admin Dashboard: Verify metrics unchanged (patients today, active rooms, emergency cases)
- [ ] 50. HOD Dashboard: Verify work logs, audit logs display correctly

---

## Rollout Plan

### Step 1: Backend Implementation (Day 1)
1. Extend `UserRole` enum (add PGStudent, UGStudent, Intern)
2. Add 5 fields to `ConsultationRequest` entity
3. Create and run EF Core migration
4. Implement GET `/api/users/duty-cover` endpoint (actual staff only, return empty if none exist)
5. Update POST `/api/consultations/send` with 12 validations + duration persistence
6. Implement POST `/api/consultations/{requestId}/start` (authorization, availability checks)
7. Implement POST `/api/consultations/{requestId}/end` (authorization for consulting doctor + duty-cover)
8. Implement GET `/api/consultations/active` (check all 3 roles: requester, consultant, duty-cover)
9. Implement `ExpertDiscussionExpirationService` with idempotency + concurrency-safety
10. Register hosted service in `Program.cs`
11. Test scenarios 1-26 (backend tests)

### Step 2: Frontend Implementation (Day 2)
1. Change line 103 in `investigation-room.component.html` (remove hardcoded `true`)
2. Add HttpClient import to `break-modal.component.ts`
3. Replace `fetchSpecialists()` with `loadAvailableDoctors()` (.NET API call)
4. Add `loadDutyCoverStaff()` method
5. Update `sendExpertDiscussionRequest()` with duration + duty-cover fields
6. Add duty-cover UI in `break-modal.component.html` (category dropdown, person dropdown, duration input)
7. Add active discussion banner in `investigation-room.component.html`
8. Implement `checkActiveDiscussion()`, `startActiveDiscussionPolling()`, `endDiscussion()` in `.ts`
9. Test scenarios 27-39 (frontend tests)

### Step 3: Integration & Preservation Testing (Day 3)
1. Full workflow: Create request → Accept → Start → Manual end
2. Full workflow: Create request → Accept → Start → Auto-complete (wait for expiration)
3. Bio break + discussion interaction: Start bio break → Verify not available for discussion
4. Concurrent prevention: Requesting doctor tries to start another discussion while active → blocked
5. Duty-cover blocking: Duty-cover person tries to be assigned to another discussion while active → blocked
6. Cross-role testing: Verify requester cannot start/end, consulting doctor can start/end, duty-cover can end
7. Test all 11 preservation scenarios (40-50): Bio Break, Call Patient, Start Scan, Complete Scan, No Show, Queue, Priority, Admin/HOD dashboards

### Step 4: Production Deployment (Day 4)
1. Backup production database
2. Run migration: `dotnet ef database update --project backend/Radiology.Infrastructure --startup-project backend/Radiology.Api`
3. Deploy backend (zero downtime)
4. Deploy frontend
5. Monitor hosted service logs: `tail -f /var/log/radiology-api.log | grep "ExpertDiscussionExpirationService"`
6. Monitor validation errors: Check error logs for "Failed to send request" messages
7. User acceptance testing with 2-3 radiologists

---

## Success Metrics

- ✅ No dummy staff records in database (verified: empty array returned when no PG students exist)
- ✅ Consulting doctor and duty-cover person stored separately (`ToDoctorId` ≠ `DutyCoverPersonId`)
- ✅ Duty-cover person is REQUIRED (validation fails if not provided or same as requester/consultant)
- ✅ Duration persisted in `/send`, used in `/start`, `ExpectedEndAt` calculated correctly
- ✅ All 3 roles (requester, consultant, duty-cover) blocked during active discussion
- ✅ Discussions auto-complete via backend hosted service (idempotent, concurrency-safe, works after restart)
- ✅ All timestamps stored in UTC (`timestamptz`), backend calculates timing, frontend displays only
- ✅ Authorization enforced: only consultant starts, consultant + duty-cover can end
- ✅ Zero changes to Bio Break, patient queues, workflows, Admin/HOD pages (preservation verified)

---

## Mandatory Corrections Verification Table

| # | Correction | Incorporated? | Evidence in Plan |
|---|------------|---------------|------------------|
| 1 | Actual staff records only | ✅ Yes | Line 350-370: GET `/api/users/duty-cover` queries `_db.Users` table, returns empty array if no records exist. No seeding code. |
| 2 | Actual BreakLog structure | ✅ Yes | Line 150-162: Documented existing `BreakLogs` table schema (`UserId`, `BreakStart`, `BreakEnd`). Availability query: `BreakEnd == null` (line 383-385). |
| 3 | Mandatory duty coverage | ✅ Yes | Line 492-498: `dutyCoverPersonId` REQUIRED validation. Line 507-511: Validate `dutyCoverPersonId ≠ fromDoctorId` and `≠ toDoctorId`. |
| 4 | Duration persistence | ✅ Yes | Line 475: `requestedDurationMinutes` saved in `/send`. Line 554-556: `/start` reads saved duration, calculates `ExpectedEndAt = StartedAt + RequestedDurationMinutes`. |
| 5 | Correct availability scope | ✅ Yes | Line 652-654: GET `/api/consultations/active` checks all 3 roles (`FromDoctorId`, `ToDoctorId`, `DutyCoverPersonId`). Line 547-561: `/start` checks consultant + duty-cover availability. Line 390-392: GET `/api/users/duty-cover` checks all 3 roles. |
| 6 | Concurrency-safe expiration | ✅ Yes | Line 713-738: Hosted service uses `ExecuteUpdateAsync()` (atomic SQL UPDATE, not ToListAsync). Line 723: `r.EndedAt == null` idempotency check. Appendix D: SQL verification showing UPDATE runs twice = 1 row affected. |
| 7 | UTC consistency | ✅ Yes | Line 134-138: All new fields use `timestamptz`. Line 554, 598, 723: Backend uses `DateTime.UtcNow`. Line 668-676: Backend calculates elapsed/remaining, frontend displays only (line 898-909). |
| 8 | Authorization & status transitions | ✅ Yes | Line 536-540: Only consultant can start. Line 584-591: Consultant OR duty-cover can end. Line 541-543, 592-595: Status transition validation (`Accepted` → `InConsultation` → `Completed`). |
| 9 | Preservation | ✅ Yes | Line 1017-1038: 11 preservation test scenarios. Bio Break logic unchanged (uses existing `ResourceService.StartBioBreakAsync`, line 160). Zero modifications to patient queue, workflows, dashboards. |

## Four Additional Corrections Verification

| # | Additional Correction | Incorporated? | Evidence in Plan |
|---|----------------------|---------------|------------------|
| 1 | Real atomic expiration | ✅ Yes | Line 713-738: `ExecuteUpdateAsync()` generates single atomic UPDATE statement (not ToListAsync + loop + SaveChangesAsync). Appendix D (line 1250-1285): SQL shows idempotency verification. No concurrency token configuration needed. |
| 2 | Requesting radiologist availability | ✅ Yes | Line 390-392: GET `/api/users/duty-cover` checks `FromDoctorId` in active discussion query. Line 517-525: POST `/api/consultations/send` validates requesting radiologist availability (checks all 3 roles). Line 547-554: POST `/api/consultations/{requestId}/start` checks requesting radiologist availability before starting. |
| 3 | Concurrent assignments and starts | ✅ Yes | Line 484: POST `/api/consultations/send` uses `BeginTransactionAsync(IsolationLevel.Serializable)`. Line 155-182: Unique partial indexes on `to_doctor_id`, `duty_cover_person_id`, `from_doctor_id` WHERE `status='in_consultation' AND ended_at IS NULL`. Line 589-595: Exception handling for unique constraint violations. Test scenarios 30-35 (line 1095-1105) verify race conditions. |
| 4 | Verify actual PostgreSQL mappings | ✅ Yes | Line 155-182: Migration SQL uses correct types: `duty_cover_person_id INTEGER` (FK to `users.id`), status partial index uses `status = 'in_consultation'` (lowercase text, not enum integer). Line 148-150: Entity mapping documented: `Status` stored as lowercase string via `HasConversion(v => v.ToString().ToLower())`. |

---

## Risk Mitigation

### Risk 1: No PG Students/Interns in Database
**Mitigation**: GET `/api/users/duty-cover` returns empty array gracefully. Frontend shows "No staff available in this category" message. User can try another category.

### Risk 2: Duty-Cover Person Becomes Unavailable Between Selection and Submission
**Mitigation**: Backend revalidates availability in POST `/api/consultations/send` before creating request. Returns clear error message: "Duty-cover person is currently unavailable."

### Risk 3: Hosted Service Stopped or Failed
**Mitigation**: Add health check endpoint `/api/health` that verifies hosted service last run time. Alert if > 5 minutes since last check.

### Risk 4: Multiple Backend Instances Duplicate Auto-Completion
**Mitigation**: Idempotency check `r.EndedAt == null` in hosted service query. EF Core optimistic concurrency prevents duplicate updates.

### Risk 5: Frontend Shows Stale Timing Data
**Mitigation**: Poll GET `/api/consultations/active` every 60 seconds. Display elapsed/remaining from backend response (not calculated in frontend).

---

## Appendices

### Appendix A: Entity Relationship Diagram (Updated)
```
users
├── id (PK, int)
├── employee_id (string)
├── name (string)
├── email (string)
├── role (UserRole enum: Admin, HOD, Receptionist, Radiologist, Nurse, Technician, PGStudent, UGStudent, Intern)
└── is_active (bool)

break_logs
├── id (PK, int)
├── user_id (FK → users, int)
├── room_id (string, nullable)
├── break_start (timestamptz, nullable)
├── break_end (timestamptz, nullable) ← NULL = active break
├── reason (string, nullable)
└── duration_minutes (int, nullable)

consultation_requests
├── id (PK, string)
├── from_doctor_id (string) ──────────────── REQUESTING DOCTOR
├── from_doctor_name (string)
├── from_room_id (string)
├── from_room_name (string)
├── to_doctor_id (string) ────────────────── CONSULTING DOCTOR
├── to_doctor_name (string)
├── patient_id (int)
├── token_number (string)
├── patient_name (string)
├── protocol (string)
├── notes (string)
├── status (DiscussionStatus enum)
├── created_at (timestamptz)
├── updated_at (timestamptz, nullable)
├── started_at (timestamptz, nullable) ───── NEW: Set when discussion starts
├── requested_duration_minutes (int, nullable) ─ NEW: Saved when request created
├── ended_at (timestamptz, nullable) ──────── NEW: Set when discussion ends
├── duty_cover_person_id (int, nullable, FK → users) ─ NEW: REQUIRED for new requests
└── duty_cover_category (string, nullable) ── NEW: REQUIRED for new requests
```

### Appendix B: Availability Logic Flow
```
User attempts to be assigned to discussion (as consultant OR duty-cover)
   ↓
Backend checks:
   1. BreakLogs WHERE UserId = {userId} AND BreakEnd IS NULL
      → If found: UNAVAILABLE ("on bio break until {estimated end}")
   2. ConsultationRequests WHERE Status = 'in_consultation' 
                              AND (ToDoctorId = {userId} OR DutyCoverPersonId = {userId})
      → If found: UNAVAILABLE ("in expert discussion until {expected end}")
   3. If both checks pass: AVAILABLE
```

### Appendix C: Status Transition Diagram
```
Pending ──────────────────────► Accepted ──────────────► InConsultation ──────────────► Completed
   │                                │                           │                              ▲
   │                                │                           │                              │
   │                                │                           │                              │
   ▼                                ▼                           └──────────────────────────────┘
Rejected                        Reassigned                      (Manual end OR auto-expiration)
                                   │
                                   │
                                   └──────► Accepted (new consulting doctor)
```

### Appendix D: Atomic Auto-Completion SQL

**EF Core ExecuteUpdateAsync() generates:**
```sql
-- ✅ ATOMIC: Single UPDATE statement, not SELECT + loop + UPDATE
-- ✅ IDEMPOTENT: WHERE clause includes ended_at IS NULL
-- ✅ CONCURRENCY-SAFE: Multiple backend instances can execute simultaneously

UPDATE consultation_requests
SET 
    status = 'completed',
    ended_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE 
    status = 'in_consultation'
    AND started_at IS NOT NULL
    AND requested_duration_minutes IS NOT NULL
    AND ended_at IS NULL  -- ✅ Idempotency: skip already-completed discussions
    AND (started_at + (requested_duration_minutes || ' minutes')::INTERVAL) <= CURRENT_TIMESTAMP;

-- PostgreSQL handles row-level locking automatically
-- If two backend instances execute this simultaneously:
--   1. First UPDATE locks matching rows, updates them, commits
--   2. Second UPDATE finds 0 matching rows (ended_at no longer NULL), updates nothing
-- Result: Each discussion completed exactly once, no duplicates
```

**Verification Query** (to test idempotency):
```sql
-- Create test data: 1 expired discussion
INSERT INTO consultation_requests (id, from_doctor_id, to_doctor_id, status, started_at, requested_duration_minutes, created_at)
VALUES ('test-expired-1', '1', '2', 'in_consultation', CURRENT_TIMESTAMP - INTERVAL '31 minutes', 30, CURRENT_TIMESTAMP);

-- Run auto-completion twice (simulating two backend instances)
-- First run: 1 row updated
UPDATE consultation_requests SET status = 'completed', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE status = 'in_consultation' AND started_at IS NOT NULL AND requested_duration_minutes IS NOT NULL AND ended_at IS NULL
  AND (started_at + (requested_duration_minutes || ' minutes')::INTERVAL) <= CURRENT_TIMESTAMP;
-- Result: UPDATE 1

-- Second run: 0 rows updated (ended_at IS NOT NULL now)
UPDATE consultation_requests SET status = 'completed', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE status = 'in_consultation' AND started_at IS NOT NULL AND requested_duration_minutes IS NOT NULL AND ended_at IS NULL
  AND (started_at + (requested_duration_minutes || ' minutes')::INTERVAL) <= CURRENT_TIMESTAMP;
-- Result: UPDATE 0

-- ✅ Idempotency verified: Same UPDATE run twice affects row only once
```

---

**END OF PHASE 2 REVISED PLAN**
