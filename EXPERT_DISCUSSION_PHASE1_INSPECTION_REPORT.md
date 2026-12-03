# PHASE 1 — EXPERT DISCUSSION INSPECTION REPORT

**EXECUTION MODE**: Inspection Only - No Modifications  
**DATE**: 2026-12-01  
**SCOPE**: Investigation Room Expert Discussion Functionality  

---

## EXECUTIVE SUMMARY

Expert Discussion functionality is **PARTIALLY IMPLEMENTED** with foundational backend/database infrastructure in place, but **FRONTEND DISABLED** and **MISSING KEY FEATURES** for Phase 2 implementation requirements.

**Current Status**:
- ✅ Backend API endpoints exist
- ✅ Database entity (`ConsultationRequest`) exists
- ✅ Basic consultation request flow implemented
- ❌ **NO timing/duration fields** in database
- ❌ **NO duty-cover person** concept
- ❌ **NO PG Student/UG Student/Intern** categories
- ❌ **Frontend disabled** (`expertDiscussionDisabled` hardcoded to `true`)
- ❌ **NO separate doctor consultation vs duty-cover** fields

---

## 1. ROOT CAUSE: WHY EXPERT DISCUSSION IS DISABLED

### Investigation Room Component

**File**: `frontend-angular/src/app/features/investigation-room/investigation-room.component.html`

**Line 103**:
```html
[expertDiscussionDisabled]="true"
[expertDiscussionDisabledReason]="'Expert Discussion is currently disabled.'"
```

**Root Cause**: **HARDCODED DISABLED STATE** in Investigation Room template.

### Break Modal Component

**File**: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.html`

**Lines 48-70**: Expert Discussion option card with disabled CSS class and click handler:
```html
<div
  class="break-option-card break-option-card--disabled"
  (click)="toast.emit('Expert Discussion is currently disabled.')"
  title="Expert Discussion is currently disabled."
>
```

**Current Disabled Logic** (TypeScript):

**File**: `frontend-angular/src/app/features/investigation-room/investigation-room.component.ts`

**Lines 723-738**:
```typescript
get hasPendingOutgoingDiscussion(): boolean {
  return this.discussionRequests.some(
    (req) => Number(req.fromDoctorId) === Number(this.resolvedDoctorDbId) && req.status === 'pending'
  );
}

get hasActiveDiscussion(): boolean {
  return this.discussionRequests.some(
    (req) => (Number(req.fromDoctorId) === Number(this.resolvedDoctorDbId) ||
              Number(req.toDoctorId) === Number(this.resolvedDoctorDbId)) &&
        (req.status === 'accepted' || req.status === 'in_consultation')
  );
}

get expertDiscussionDisabled(): boolean {
  return this.hasPendingOutgoingDiscussion || this.hasActiveDiscussion;
}
```

**Analysis**: The component has logic to disable Expert Discussion when:
1. User has a pending outgoing request
2. User is currently in an active discussion

However, the **template overrides this** with hardcoded `[expertDiscussionDisabled]="true"`.

**TO ENABLE (Phase 2)**: Change line 103 in `investigation-room.component.html` from:
```html
[expertDiscussionDisabled]="true"
```
To:
```html
[expertDiscussionDisabled]="expertDiscussionDisabled"
```

---

## 2. EXISTING EXPERT DISCUSSION IMPLEMENTATION

### Backend Components

#### Database Entity

**File**: `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`

**Lines 44-67**: `ConsultationRequest` Entity
```csharp
public class ConsultationRequest
{
    public string Id { get; set; } = string.Empty; // e.g. req-001
    public string Type { get; set; } = "expert_discussion";
    public string FromDoctorId { get; set; } = string.Empty;
    public string FromDoctorName { get; set; } = string.Empty;
    public string FromRoomId { get; set; } = string.Empty;
    public string FromRoomName { get; set; } = string.Empty;
    public string ToDoctorId { get; set; } = string.Empty;
    public string ToDoctorName { get; set; } = string.Empty;
    public int PatientId { get; set; }
    public string TokenNumber { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string Protocol { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public DiscussionStatus Status { get; set; } = DiscussionStatus.Pending;
    public string? TimestampStr { get; set; }  // ⚠️ STRING, not DateTime
    public string? ReassignmentDetails { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
```

**❌ MISSING FIELDS FOR PHASE 2 REQUIREMENTS**:
- No `StartedAt` timestamp (DateTime)
- No `RequestedDuration` (int minutes)
- No `EndedAt` timestamp (DateTime)
- No `DutyCoverPersonId` (doctor/PG/intern covering duties)
- No `DutyCoverCategory` (enum: Doctor, PGStudent, UGStudent, Intern)
- No `ElapsedMinutes` calculation support
- No `RemainingMinutes` calculation support

**✅ REUSABLE**:
- `FromDoctorId` / `FromDoctorName` → Requesting doctor (Radiologist)
- `ToDoctorId` / `ToDoctorName` → **CAN REUSE** as consulting doctor
- `Status` enum supports workflow states
- `Notes` for clinical query

#### Status Enum

**File**: `backend/Radiology.Domain/Enums/DomainEnums.cs`

**Lines 47-55**:
```csharp
public enum DiscussionStatus
{
    Pending,       // ✅ Request sent, awaiting specialist response
    Accepted,      // ✅ Specialist accepted
    Reassigned,    // ✅ Redirected to different specialist
    InConsultation,// ✅ Discussion actively happening
    Completed,     // ✅ Discussion finished
    Rejected       // ✅ Specialist declined
}
```

**✅ REUSABLE**: Status enum covers expected workflow states.

**⚠️ MISSING**: No automatic state transition from `InConsultation` → `Completed` when duration expires.

#### Backend API

**File**: `backend/Radiology.Api/Controllers/WorkflowControllers.cs`

**Existing Endpoints**:

1. **GET** `/api/consultations/doctor/{doctorId}`
   - Returns all consultation requests for a doctor (sent or received)
   - **File**: Lines 23-27
   - **Reusable**: Can query discussion state

2. **POST** `/api/consultations/send`
   - Creates new consultation request
   - **File**: Lines 29-34
   - **Reusable**: Can send discussion request
   - **⚠️ MISSING**: Duration parameter, duty-cover person

3. **PUT** `/api/consultations/{requestId}/status`
   - Updates discussion status
   - **File**: Lines 36-41
   - **Reusable**: Can transition states

4. **POST** `/api/consultations/{requestId}/reassign`
   - Reassigns to different doctor
   - **File**: Lines 43-48
   - **Reusable**: Can reassign if specialist unavailable

#### Backend Service

**File**: `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`

**Class**: `ConsultationService` (Lines 10-124)

**Methods**:
- `GetRequestsForDoctorAsync(doctorId)` - Retrieves requests
- `SendRequestAsync(dto)` - Creates request + audit log
- `UpdateStatusAsync(requestId, status)` - Updates status
- `ReassignDoctorAsync(requestId, newDoctorId, newDoctorName)` - Reassigns

**✅ REUSABLE**: Core CRUD operations exist.

**❌ MISSING**:
- No `StartDiscussionAsync()` to record start timestamp
- No `EndDiscussionAsync()` to record end timestamp
- No `GetActiveDiscussionAsync()` to retrieve ongoing discussion with timing
- No background job to auto-complete when duration expires

---

### Frontend Components

#### Break Modal

**File**: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.ts`

**Key Methods**:

**Lines 59-77**: `fetchSpecialists()` - Calls Supabase RPC `get_available_expert_specialists`
```typescript
const { data, error } = await this.supabase.client.rpc('get_available_expert_specialists', {
  p_requesting_doctor_id: this.effectiveDoctorDbId,
});
```

**⚠️ DEPENDENCY**: Relies on **Supabase RPC function** `get_available_expert_specialists`.

**CANNOT VERIFY**: Whether this Supabase function exists. Project uses PostgreSQL + .NET backend, not Supabase as primary database.

**Lines 82-130**: `handleSendExpertRequest()` - Sends discussion request via Supabase RPC `create_expert_discussion_request`

**⚠️ DEPENDENCY**: Another **Supabase RPC function**.

**ISSUE**: Frontend bypasses .NET API and calls Supabase directly for Expert Discussion, while Bio Break uses .NET API.

**✅ REUSABLE LOGIC**:
- Target doctor selection dropdown (lines 110-128 in HTML)
- Clinical notes textarea
- Form validation

**❌ MISSING**:
- No duty-cover person selection UI
- No staff category dropdown (Doctor/PG Student/UG Student/Intern)
- No duration input field
- No timing display (elapsed/remaining)

---

## 3. DOCTOR RETRIEVAL MECHANISM

### Current Implementation

#### User Entity

**File**: `backend/Radiology.Domain/Entities/User.cs`

**Lines 5-28**: User entity with roles
```csharp
public class User
{
    public int Id { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Radiologist;
    public string Department { get; set; } = "Radiology";
    public bool IsActive { get; set; } = true;
    public string? AssignedRoom { get; set; }
    // ...
}
```

#### User Roles Enum

**File**: `backend/Radiology.Domain/Enums/DomainEnums.cs`

**Lines 3-11**:
```csharp
public enum UserRole
{
    Admin,
    HOD,
    Receptionist,
    Radiologist,  // ← Doctors are "Radiologist" role
    Nurse,
    Technician
}
```

**❌ MISSING ROLES**:
- No `PGStudent` (Post-Graduate Student)
- No `UGStudent` (Under-Graduate Student)
- No `Intern`

**Current Available Roles**: Only 6 enum values. Requirements need 3 additional categories.

#### Doctor Retrieval API

**File**: `backend/Radiology.Infrastructure/Services/UserService.cs`

**Method**: `GetAllUsersAsync()`

**Can query by role**:
```csharp
if (!string.IsNullOrWhiteSpace(roleFilter) && Enum.TryParse<UserRole>(roleFilter, true, out var r))
{
    query = query.Where(u => u.Role == r);
}
```

**Usage**: Frontend can call `/api/users?role=Radiologist` to get all doctors.

**✅ REUSABLE**: Can retrieve doctors for "consulting doctor" dropdown.

**❌ LIMITATION**: Cannot retrieve PG Students, Interns (roles don't exist).

#### Seeded Doctors

**File**: `backend/Radiology.Infrastructure/Data/DatabaseSeeder.cs`

**Lines 69-120**: Seeded users

**Radiologists in Seed Data**:
1. Dr. L. Meenakshi (HOD) - EMP-037
2. Dr. S. Karthikeyan (Radiologist) - EMP-001
3. Pradeep (Radiologist) - EMP-010
4. Dr. R. Anuradha (Radiologist) - EMP-004
5. Dr. M. Vijay (Radiologist) - EMP-006

**❌ NO PG STUDENTS, INTERNS, UG STUDENTS** in seed data.

---

## 4. DUTY-COVER STAFF RETRIEVAL

### Current State: **DOES NOT EXIST**

**Finding**: No concept of "duty-cover person" or temporary duty assignment in the codebase.

#### Existing Mechanisms

**1. Room Assignment**

**Entity**: `User` table has `AssignedRoom` field (nullable string)

**File**: `backend/Radiology.Domain/Entities/User.cs` Line 23
```csharp
public string? AssignedRoom { get; set; }
```

**Purpose**: Persistent room assignment (e.g., "room-ct301")

**❌ NOT SUITABLE**: This is permanent assignment, not temporary during discussion.

**2. Break Logs**

**Entity**: `BreakLog` - Tracks bio breaks

**File**: `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` Lines 28-42
```csharp
public class BreakLog
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? RoomId { get; set; }
    public DateTime? BreakStart { get; set; }
    public DateTime? BreakEnd { get; set; }
    public string? Reason { get; set; }
    public int? DurationMinutes { get; set; }
    // ...
}
```

**Purpose**: Logs when doctor takes bio break (personal break, not consultation)

**❌ NO DUTY-COVER CONCEPT**: Break log does NOT record who covers duties during break.

**Current Bio Break Behavior** (Analysis):
- Room status set to "on break" (not visible in entity, likely frontend-only or Supabase)
- **Patient queue preserved** (no reassignment)
- **Room remains locked** to original doctor
- **NO substitution** - room is simply paused

**Conclusion**: Bio Break does NOT use duty-cover because room is frozen, not handed off.

#### Required Implementation for Expert Discussion

**Phase 2 MUST ADD**:

1. **New Fields in `ConsultationRequest` entity**:
```csharp
public int? DutyCoverPersonId { get; set; }  // User.Id of covering person
public string? DutyCoverCategory { get; set; } // "Doctor", "PGStudent", "UGStudent", "Intern"
```

2. **New Enum** (optional, or use string):
```csharp
public enum DutyCoverCategory
{
    Doctor,
    PGStudent,
    UGStudent,
    Intern
}
```

3. **New User Roles** in `UserRole` enum:
```csharp
public enum UserRole
{
    Admin,
    HOD,
    Receptionist,
    Radiologist,
    Nurse,
    Technician,
    PGStudent,   // ← NEW
    UGStudent,   // ← NEW
    Intern       // ← NEW
}
```

4. **API to Retrieve Available Duty-Cover Staff**:

**New Endpoint**: `GET /api/users/duty-cover?category={Doctor|PGStudent|UGStudent|Intern}&excludeUserId={currentDoctorId}`

**Purpose**: Returns staff available to cover duties (not currently on break or in discussion).

---

## 5. STAFF CATEGORY RETRIEVAL (PG Student, UG Student, Intern)

### Current State: **DOES NOT EXIST**

**Finding**: No PG Student, UG Student, or Intern roles in the system.

#### Required Implementation

**Step 1**: Extend `UserRole` enum (file: `backend/Radiology.Domain/Enums/DomainEnums.cs`)

**Add**:
```csharp
public enum UserRole
{
    Admin,
    HOD,
    Receptionist,
    Radiologist,
    Nurse,
    Technician,
    PGStudent,   // Post-Graduate Student
    UGStudent,   // Under-Graduate Student
    Intern       // Medical Intern
}
```

**Step 2**: Seed sample staff in database

**File**: `backend/Radiology.Infrastructure/Data/DatabaseSeeder.cs`

**Add to user seed list**:
```csharp
new User 
{ 
    EmployeeId = "PG-001", 
    Name = "Dr. Anjali Kumar (PG-2)", 
    Email = "anjali.pg@example.com",
    Role = UserRole.PGStudent,
    Department = "Radiology",
    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
    IsActive = true
},
new User 
{ 
    EmployeeId = "UG-001", 
    Name = "Rahul Sharma (UG-Final Year)", 
    Email = "rahul.ug@example.com",
    Role = UserRole.UGStudent,
    Department = "Radiology",
    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
    IsActive = true
},
new User 
{ 
    EmployeeId = "INT-001", 
    Name = "Priya Reddy (Intern)", 
    Email = "priya.intern@example.com",
    Role = UserRole.Intern,
    Department = "Radiology",
    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
    IsActive = true
}
```

**Step 3**: Frontend dropdown to select category, then filter staff by that category.

**API Call**: `GET /api/users?role=PGStudent` → Returns all PG Students.

---

## 6. BACKEND TIMING ARCHITECTURE

### Existing Timestamp Infrastructure

#### Entity Fields

**ConsultationRequest** entity has:
- ✅ `DateTime CreatedAt` - When request was created
- ✅ `DateTime? UpdatedAt` - Last modification
- ⚠️ `string? TimestampStr` - Display-only time string (e.g., "02:45 PM")

**❌ MISSING**:
- `DateTime? StartedAt` - When discussion actually started (status changed to InConsultation)
- `int? RequestedDurationMinutes` - How long discussion should last
- `DateTime? EndedAt` - When discussion ended

#### BreakLog Reference (Bio Break Implementation)

**File**: `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` Lines 28-42

**BreakLog** entity HAS proper timing:
```csharp
public DateTime? BreakStart { get; set; }
public DateTime? BreakEnd { get; set; }
public int? DurationMinutes { get; set; }
```

**✅ REUSABLE PATTERN**: Expert Discussion should follow same timestamp pattern as Bio Break.

#### Calculation Approach

**Current Bio Break Timing** (Frontend):

**File**: `frontend-angular/src/app/features/investigation-room/investigation-room.component.ts`

**Lines 697-712**: `checkActiveBioBreak()` method
```typescript
const { data: activeBreak } = await this.supabase.client.rpc('get_active_doctor_bio_break', {
  p_doctor_id: doctorDbId,
});

if (activeBreak && activeBreak.started_at) {
  const startMs = new Date(activeBreak.started_at).getTime();
  const endMs = startMs + BIO_BREAK_DURATION_SECONDS * 1000;
  const remaining = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));

  this.isOnBioBreak = true;
  this.bioBreakSecondsLeft = remaining;
  // ...
}
```

**Analysis**: 
- ✅ Backend stores `BreakStart` timestamp
- ✅ Frontend calculates elapsed/remaining from timestamp
- ✅ Countdown ticker runs in frontend (1-second interval)
- ❌ **NO BACKEND AUTO-TRANSITION** when time expires

**Recommended Approach for Expert Discussion**:

1. **Backend records `StartedAt` timestamp** when status changes to `InConsultation`
2. **Backend calculates** `ElapsedMinutes` and `RemainingMinutes` on each GET request:
```csharp
public int ElapsedMinutes => StartedAt.HasValue 
    ? (int)(DateTime.UtcNow - StartedAt.Value).TotalMinutes 
    : 0;

public int RemainingMinutes => StartedAt.HasValue && RequestedDurationMinutes.HasValue
    ? Math.Max(0, RequestedDurationMinutes.Value - ElapsedMinutes)
    : 0;
```

3. **Frontend polls** `/api/consultations/doctor/{id}` every 5-10 seconds to get updated timing
4. **Frontend displays** elapsed/remaining (no calculation in frontend)

**Background Processing** (Optional but Recommended):

**File**: `backend/Radiology.Infrastructure/Services/ScheduledTokenActivationService.cs`

**Existing**: Hosted service that runs scheduled token activation.

**Can Add**: Similar hosted service to auto-complete expired discussions:

```csharp
public class ExpertDiscussionMonitorService : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            // Every 1 minute, check for expired discussions
            var expiredDiscussions = await _db.ConsultationRequests
                .Where(r => r.Status == DiscussionStatus.InConsultation 
                         && r.StartedAt != null 
                         && r.RequestedDurationMinutes != null
                         && EF.Functions.DateDiffMinute(r.StartedAt, DateTime.UtcNow) >= r.RequestedDurationMinutes)
                .ToListAsync(stoppingToken);

            foreach (var discussion in expiredDiscussions)
            {
                discussion.Status = DiscussionStatus.Completed;
                discussion.EndedAt = DateTime.UtcNow;
            }

            await _db.SaveChangesAsync(stoppingToken);
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }
}
```

**Registration** in `Program.cs`:
```csharp
builder.Services.AddHostedService<ExpertDiscussionMonitorService>();
```

**Conclusion**: 
- ✅ Timestamp-based timing is **sufficient** (persist `StartedAt` + `RequestedDurationMinutes`)
- ✅ Backend calculates elapsed/remaining on each request
- ✅ Frontend polls for updates
- ⚠️ Background service **OPTIONAL** but recommended for automatic status transitions

---

## 7. DATABASE SCHEMA CHANGES REQUIRED

### New Fields for `ConsultationRequest` Table

**Table**: `consultation_requests`

**Add Columns**:
```sql
ALTER TABLE consultation_requests
ADD COLUMN started_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN requested_duration_minutes INTEGER,
ADD COLUMN ended_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN duty_cover_person_id INTEGER,
ADD COLUMN duty_cover_category TEXT;
```

**Entity Update** (`backend/Radiology.Domain/Entities/WorkAndConsultation.cs`):
```csharp
public class ConsultationRequest
{
    // ... existing fields ...
    public DateTime? StartedAt { get; set; }
    public int? RequestedDurationMinutes { get; set; }
    public DateTime? EndedAt { get; set; }
    public int? DutyCoverPersonId { get; set; }
    public string? DutyCoverCategory { get; set; } // "Doctor", "PGStudent", "UGStudent", "Intern"
    
    // Computed properties (not in database)
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public int ElapsedMinutes => StartedAt.HasValue 
        ? (int)(DateTime.UtcNow - StartedAt.Value).TotalMinutes 
        : 0;
    
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public int RemainingMinutes => StartedAt.HasValue && RequestedDurationMinutes.HasValue
        ? Math.Max(0, RequestedDurationMinutes.Value - ElapsedMinutes)
        : 0;
}
```

### Migration Required

**File**: Create new migration file

**Command**:
```bash
cd backend
dotnet ef migrations add AddExpertDiscussionTiming --project Radiology.Infrastructure --startup-project Radiology.Api
```

**Migration Content** (auto-generated):
```csharp
migrationBuilder.AddColumn<DateTime>(
    name: "StartedAt",
    table: "consultation_requests",
    type: "timestamp with time zone",
    nullable: true);

migrationBuilder.AddColumn<int>(
    name: "RequestedDurationMinutes",
    table: "consultation_requests",
    type: "integer",
    nullable: true);

migrationBuilder.AddColumn<DateTime>(
    name: "EndedAt",
    table: "consultation_requests",
    type: "timestamp with time zone",
    nullable: true);

migrationBuilder.AddColumn<int>(
    name: "DutyCoverPersonId",
    table: "consultation_requests",
    type: "integer",
    nullable: true);

migrationBuilder.AddColumn<string>(
    name: "DutyCoverCategory",
    table: "consultation_requests",
    type: "text",
    nullable: true);
```

**Apply Migration** (Phase 2 only):
```bash
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

**Production Deploy**: Render.com will auto-apply migration on next Git push (Program.cs calls `MigrateAsync()`).

---

## 8. EXISTING APIS THAT CAN BE REUSED

### ✅ REUSABLE APIS

**1. Get Consultation Requests**
- **Endpoint**: `GET /api/consultations/doctor/{doctorId}`
- **File**: `backend/Radiology.Api/Controllers/WorkflowControllers.cs` Line 23
- **Purpose**: Retrieve all discussions for a doctor
- **Reusable**: Can check if discussion is active, get timing info

**2. Send Consultation Request**
- **Endpoint**: `POST /api/consultations/send`
- **File**: Line 29
- **Purpose**: Create new discussion request
- **Needs Extension**: Add `RequestedDurationMinutes`, `DutyCoverPersonId`, `DutyCoverCategory` to DTO

**3. Update Consultation Status**
- **Endpoint**: `PUT /api/consultations/{requestId}/status`
- **File**: Line 36
- **Purpose**: Change status (Pending → Accepted → InConsultation → Completed)
- **Reusable**: Can transition to `InConsultation` and set `StartedAt`

**4. Get Users by Role**
- **Endpoint**: `GET /api/users?role={Radiologist|PGStudent|UGStudent|Intern}`
- **File**: `backend/Radiology.Api/Controllers/UsersController.cs`
- **Purpose**: Retrieve doctors or duty-cover staff by category
- **Reusable**: Can populate both dropdowns (consulting doctor + duty-cover person)

---

## 9. NEW APIS REQUIRED

### Required New Endpoints

**1. Start Discussion**
- **Endpoint**: `POST /api/consultations/{requestId}/start`
- **Purpose**: Record discussion start, set `StartedAt` timestamp, change status to `InConsultation`
- **Request Body**: None (or optional `actualDuration` override)
- **Response**: Updated `ConsultationRequestDto` with timing fields
- **Implementation**:
```csharp
[HttpPost("{requestId}/start")]
public async Task<ActionResult<ApiResponse<ConsultationRequestDto>>> StartDiscussion(string requestId)
{
    var request = await _db.ConsultationRequests.FindAsync(requestId);
    if (request == null) return NotFound(ApiResponse<ConsultationRequestDto>.Fail("Request not found"));
    
    request.Status = DiscussionStatus.InConsultation;
    request.StartedAt = DateTime.UtcNow;
    request.UpdatedAt = DateTime.UtcNow;
    
    await _db.SaveChangesAsync();
    return Ok(ApiResponse<ConsultationRequestDto>.Ok(MapToDto(request)));
}
```

**2. End Discussion**
- **Endpoint**: `POST /api/consultations/{requestId}/end`
- **Purpose**: Record discussion end, set `EndedAt` timestamp, change status to `Completed`
- **Request Body**: Optional `{ "outcome": "string" }` for notes
- **Response**: Updated `ConsultationRequestDto`

**3. Get Active Discussion**
- **Endpoint**: `GET /api/consultations/active?doctorId={id}`
- **Purpose**: Get currently active discussion for a doctor (for Investigation Room banner display)
- **Response**: `ConsultationRequestDto` with timing fields or `null`
- **Implementation**:
```csharp
[HttpGet("active")]
public async Task<ActionResult<ApiResponse<ConsultationRequestDto>>> GetActiveDiscussion([FromQuery] string doctorId)
{
    var active = await _db.ConsultationRequests
        .Where(r => (r.FromDoctorId == doctorId || r.ToDoctorId == doctorId) 
                 && (r.Status == DiscussionStatus.InConsultation || r.Status == DiscussionStatus.Accepted))
        .OrderByDescending(r => r.CreatedAt)
        .FirstOrDefaultAsync();
    
    return Ok(ApiResponse<ConsultationRequestDto>.Ok(active != null ? MapToDto(active) : null));
}
```

**4. Get Available Duty-Cover Staff**
- **Endpoint**: `GET /api/users/duty-cover?category={Doctor|PGStudent|UGStudent|Intern}&excludeUserId={id}`
- **Purpose**: Retrieve staff available to cover duties (not on break, not in discussion)
- **Response**: `List<UserDto>` filtered by category and availability

---

## 10. MINIMUM FILES REQUIRING MODIFICATION (PHASE 2)

### Backend Files (10 files)

**1. Enums** (1 file)
- ✏️ `backend/Radiology.Domain/Enums/DomainEnums.cs`
  - Add `PGStudent`, `UGStudent`, `Intern` to `UserRole` enum

**2. Entities** (1 file)
- ✏️ `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`
  - Add fields: `StartedAt`, `RequestedDurationMinutes`, `EndedAt`, `DutyCoverPersonId`, `DutyCoverCategory`
  - Add computed properties: `ElapsedMinutes`, `RemainingMinutes`

**3. DTOs** (1 file)
- ✏️ `backend/Radiology.Application/DTOs/WorkflowDtos.cs`
  - Add fields to `ConsultationRequestDto`: `startedAt`, `requestedDurationMinutes`, `endedAt`, `elapsedMinutes`, `remainingMinutes`, `dutyCoverPersonId`, `dutyCoverCategory`

**4. Service Interface** (1 file)
- ✏️ `backend/Radiology.Application/Interfaces/ServiceInterfaces.cs`
  - Add: `Task<ApiResponse<ConsultationRequestDto>> StartDiscussionAsync(string requestId)`
  - Add: `Task<ApiResponse<ConsultationRequestDto>> EndDiscussionAsync(string requestId)`
  - Add: `Task<ApiResponse<ConsultationRequestDto>> GetActiveDiscussionAsync(string doctorId)`

**5. Service Implementation** (1 file)
- ✏️ `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`
  - Implement `StartDiscussionAsync()` - set `StartedAt`, change status to `InConsultation`
  - Implement `EndDiscussionAsync()` - set `EndedAt`, change status to `Completed`
  - Implement `GetActiveDiscussionAsync()` - query active discussion
  - Update `MapToDto()` to include timing fields

**6. Controller** (1 file)
- ✏️ `backend/Radiology.Api/Controllers/WorkflowControllers.cs`
  - Add endpoint: `POST /api/consultations/{requestId}/start`
  - Add endpoint: `POST /api/consultations/{requestId}/end`
  - Add endpoint: `GET /api/consultations/active`

**7. User Service** (1 file)
- ✏️ `backend/Radiology.Infrastructure/Services/UserService.cs`
  - Add method: `GetAvailableDutyCoverStaffAsync(category, excludeUserId)`
  - Filter out users currently on break or in discussion

**8. User Controller** (1 file)
- ✏️ `backend/Radiology.Api/Controllers/UsersController.cs`
  - Add endpoint: `GET /api/users/duty-cover`

**9. Database Seeder** (1 file)
- ✏️ `backend/Radiology.Infrastructure/Data/DatabaseSeeder.cs`
  - Add PG Student, UG Student, Intern sample users to seed data

**10. DbContext** (if needed)
- ⚠️ `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs`
  - May need to update `modelBuilder` configuration if adding FK constraints for `DutyCoverPersonId`

**Migration** (auto-generated, 2 files):
- 📄 `backend/Radiology.Infrastructure/Migrations/{timestamp}_AddExpertDiscussionTiming.cs`
- 📄 `backend/Radiology.Infrastructure/Migrations/{timestamp}_AddExpertDiscussionTiming.Designer.cs`

---

### Frontend Files (5 files)

**1. Investigation Room Component** (1 file)
- ✏️ `frontend-angular/src/app/features/investigation-room/investigation-room.component.html`
  - **Line 103**: Change `[expertDiscussionDisabled]="true"` → `[expertDiscussionDisabled]="expertDiscussionDisabled"`

**2. Break Modal Component TypeScript** (1 file)
- ✏️ `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.ts`
  - Replace Supabase RPC calls with .NET API calls
  - Add duty-cover person selection logic
  - Add duration input field
  - Update `handleSendExpertRequest()` to include new fields

**3. Break Modal Component HTML** (1 file)
- ✏️ `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.html`
  - Add duty-cover category dropdown (Doctor/PG Student/UG Student/Intern)
  - Add duty-cover person dropdown (filtered by category)
  - Add duration input (number field, default 15 minutes)
  - Remove disabled CSS class from Expert Discussion card

**4. Investigation Room TypeScript** (1 file)
- ✏️ `frontend-angular/src/app/features/investigation-room/investigation-room.component.ts`
  - Add method: `fetchActiveDiscussion()` - poll active discussion status
  - Add properties: `activeDiscussion`, `discussionElapsedMinutes`, `discussionRemainingMinutes`
  - Add polling interval (every 10 seconds) to update timing
  - Add display banner when discussion is active

**5. Current Patient Component** (1 file)
- ✏️ `frontend-angular/src/app/features/investigation-room/components/current-patient/current-patient.component.html`
  - Add discussion status banner (if active discussion)
  - Display: "In Expert Discussion with {doctorName} • {elapsed}m / {total}m • Duties covered by {coverPersonName}"

**Optional CSS** (1 file):
- ✏️ `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.css`
  - Remove `.break-option-card--disabled` styles or update for conditional disable

---

## 11. RISKS AND DEPENDENCIES

### High-Priority Risks

**1. Supabase RPC Dependency**

**Risk**: Break modal calls Supabase RPC functions (`get_available_expert_specialists`, `create_expert_discussion_request`) that may not exist.

**Evidence**: Frontend code references these functions, but project uses PostgreSQL + .NET backend, not Supabase.

**Impact**: Expert Discussion form will fail on specialist retrieval and request creation.

**Mitigation**: 
- Replace Supabase calls with .NET API calls
- Use `GET /api/users?role=Radiologist` for specialist list
- Use `POST /api/consultations/send` for request creation

**2. Missing User Roles**

**Risk**: PG Student, UG Student, Intern roles don't exist in `UserRole` enum.

**Impact**: Cannot categorize or filter duty-cover staff.

**Mitigation**: Add 3 new enum values + migration (non-breaking change).

**3. No Timing Fields in Database**

**Risk**: Cannot persist discussion duration, start/end times.

**Impact**: Cannot display elapsed/remaining time, cannot auto-complete discussions.

**Mitigation**: Add 5 new nullable columns via migration (non-breaking change).

**4. No Background Processing**

**Risk**: Discussions will not auto-complete when duration expires.

**Impact**: Users must manually end discussion, or discussion remains "in progress" indefinitely.

**Mitigation**: 
- **Phase 2 Option A**: Frontend polls and prompts user to end discussion
- **Phase 2 Option B**: Add background hosted service to auto-complete

### Medium-Priority Risks

**5. Duty-Cover Concept Undefined**

**Risk**: No existing mechanism to track who covers duties during discussion.

**Impact**: Cannot fulfill requirement: "Who will handle your duties during discussion?"

**Mitigation**: Add `DutyCoverPersonId` + `DutyCoverCategory` fields to `ConsultationRequest`.

**6. No Availability Filtering**

**Risk**: Staff list may include doctors currently on break or in discussion.

**Impact**: User may select unavailable person as duty-cover.

**Mitigation**: 
- Query `BreakLog` to exclude staff on active break
- Query `ConsultationRequest` to exclude staff in active discussion
- Filter in `GetAvailableDutyCoverStaffAsync()` method

### Low-Priority Risks

**7. Frontend Hardcoded Disable**

**Risk**: Template has `[expertDiscussionDisabled]="true"` hardcoded.

**Impact**: Even after backend ready, feature remains disabled.

**Mitigation**: Simple one-line change in HTML template (line 103).

**8. No Migration History in Production**

**Risk**: Cannot verify which migrations have been applied to Render.com database.

**Impact**: New migration may conflict or fail.

**Mitigation**: 
- EF Core checks `__EFMigrationsHistory` table automatically
- Idempotent migrations (IF NOT EXISTS checks)
- Test on local PostgreSQL before deploying

---

## 12. DEPENDENCIES

### External Dependencies

**1. PostgreSQL Database**
- **Status**: ✅ Already configured
- **Connection**: Render.com managed PostgreSQL
- **Impact**: None - database supports required schema changes

**2. Supabase Client**
- **Status**: ⚠️ OPTIONAL (project can work without it)
- **Current Use**: Break modal calls Supabase RPCs
- **Impact**: Phase 2 must replace Supabase calls with .NET API calls

**3. EF Core Migrations**
- **Status**: ✅ Already configured
- **Impact**: None - standard migration process

### Internal Dependencies

**1. User Service**
- **Status**: ✅ Exists
- **Impact**: Can reuse for doctor/staff retrieval

**2. Consultation Service**
- **Status**: ✅ Partially implemented
- **Impact**: Must extend with timing methods

**3. Break Modal Component**
- **Status**: ⚠️ Partially implemented
- **Impact**: Must add duty-cover selection UI

**4. Investigation Room Component**
- **Status**: ✅ Exists, ready for extension
- **Impact**: Must add discussion status display

---

## 13. PROPOSED PHASE 2 IMPLEMENTATION PLAN

### Step 1: Database Schema (Backend)

**Files**: 2 files
1. Add fields to `ConsultationRequest` entity
2. Create EF Core migration

**Duration**: 1 hour  
**Risk**: Low (nullable fields, non-breaking)

### Step 2: Extend User Roles (Backend)

**Files**: 2 files
1. Add `PGStudent`, `UGStudent`, `Intern` to enum
2. Seed sample users in `DatabaseSeeder.cs`

**Duration**: 30 minutes  
**Risk**: Low (enum extension)

### Step 3: Backend API Extensions (Backend)

**Files**: 4 files
1. Add timing methods to `ConsultationService`
2. Add timing endpoints to `WorkflowControllers`
3. Add duty-cover endpoint to `UsersController`
4. Update DTOs with timing fields

**Duration**: 2 hours  
**Risk**: Low (new methods, no breaking changes)

### Step 4: Frontend Enablement (Frontend)

**Files**: 1 file
1. Change hardcoded disable to computed property

**Duration**: 5 minutes  
**Risk**: None

### Step 5: Break Modal UI (Frontend)

**Files**: 2 files
1. Add duty-cover category dropdown
2. Add duty-cover person dropdown (filtered)
3. Add duration input field
4. Replace Supabase calls with .NET API calls

**Duration**: 2 hours  
**Risk**: Medium (UI changes, API integration)

### Step 6: Investigation Room Display (Frontend)

**Files**: 2 files
1. Add polling for active discussion
2. Add discussion status banner
3. Display elapsed/remaining time

**Duration**: 1.5 hours  
**Risk**: Low (display only)

### Step 7: Testing

**Duration**: 2 hours  
**Coverage**:
- Create discussion request with duty-cover person
- Start discussion (record timestamp)
- Display timing in Investigation Room
- End discussion (record end timestamp)
- Verify database fields persist

### Step 8: Optional Background Service

**Files**: 2 files
1. Create `ExpertDiscussionMonitorService`
2. Register in `Program.cs`

**Duration**: 1 hour  
**Risk**: Low (optional feature)

**Total Estimated Duration**: 10-11 hours

---

## 14. DISTINCT DATA FIELDS: CONSULTING DOCTOR VS DUTY-COVER PERSON

### Current Schema

**ConsultationRequest** entity has:
- `ToDoctorId` → Consulting doctor (specialist being requested)
- `ToDoctorName` → Consulting doctor name

**❌ MISSING**:
- `DutyCoverPersonId` → Person covering duties
- `DutyCoverCategory` → Role of covering person

### Recommended Schema

**Add to `ConsultationRequest` entity**:
```csharp
// Consulting Doctor (already exists)
public string ToDoctorId { get; set; } = string.Empty;        // e.g., "EMP-004"
public string ToDoctorName { get; set; } = string.Empty;      // e.g., "Dr. R. Anuradha"

// Duty-Cover Person (NEW)
public int? DutyCoverPersonId { get; set; }                   // User.Id (e.g., 15)
public string? DutyCoverCategory { get; set; }                 // "Doctor", "PGStudent", "UGStudent", "Intern"

// Optional: Duty-cover person name for display (denormalized)
public string? DutyCoverPersonName { get; set; }              // e.g., "Dr. Anjali Kumar (PG-2)"
```

### Database Relationship

**Foreign Key** (optional but recommended):
```sql
ALTER TABLE consultation_requests
ADD CONSTRAINT fk_duty_cover_person
FOREIGN KEY (duty_cover_person_id) 
REFERENCES users(id) 
ON DELETE SET NULL;
```

**EF Core Configuration** (`RadiologyDbContext.cs`):
```csharp
modelBuilder.Entity<ConsultationRequest>(entity =>
{
    // ... existing configuration ...
    
    entity.HasOne<User>()
          .WithMany()
          .HasForeignKey(e => e.DutyCoverPersonId)
          .OnDelete(DeleteBehavior.SetNull);
});
```

### Why Two Separate Fields Are Required

**1. Consulting Doctor** (`ToDoctorId`):
- **Purpose**: Specialist being consulted for clinical opinion
- **Source**: Radiologist/HOD from active staff list
- **Constraint**: Must be a doctor (Radiologist or HOD role)
- **Example**: "Dr. R. Anuradha" (specialist in abdominal imaging)

**2. Duty-Cover Person** (`DutyCoverPersonId`):
- **Purpose**: Staff member covering radiologist's duties during discussion
- **Source**: Doctor, PG Student, UG Student, or Intern
- **Constraint**: Must be available (not on break, not in discussion)
- **Example**: "Dr. Anjali Kumar (PG-2)" or "Priya Reddy (Intern)"

**These are INDEPENDENT selections**:
- Consulting doctor may be in Room A
- Requesting doctor is in Room B
- Duty-cover person may be in Room C (or unassigned)
- **NO automatic assignment**: User must explicitly select both

---

## 15. SUMMARY OF FINDINGS

### Existing Functionality ✅

1. Backend API endpoints for consultation requests (GET, POST, PUT)
2. `ConsultationRequest` database entity with status workflow
3. `DiscussionStatus` enum (Pending → Accepted → InConsultation → Completed)
4. Frontend Break Modal with Expert Discussion option (disabled)
5. User retrieval API with role filtering
6. Audit logging for consultation actions
7. Bio Break timing reference implementation (timestamp-based)

### Partially Implemented Functionality ⚠️

1. Break Modal has Expert Discussion UI (disabled via CSS + hardcoded prop)
2. Frontend logic to disable during active discussion (overridden by template)
3. TimestampStr field exists (display-only, not for calculations)
4. Supabase RPC calls exist (may not work, need .NET API replacement)

### Missing Functionality ❌

1. **Timing fields**: No `StartedAt`, `RequestedDurationMinutes`, `EndedAt` in database
2. **Duty-cover concept**: No fields for duty-cover person or category
3. **User roles**: No `PGStudent`, `UGStudent`, `Intern` enum values
4. **APIs**: No `/start`, `/end`, `/active` discussion endpoints
5. **Frontend UI**: No duty-cover selection, no duration input, no timing display
6. **Background processing**: No auto-complete when duration expires
7. **Availability filtering**: No check if duty-cover person is available

### Proposed Changes (Phase 2)

**Backend**:
- Add 5 fields to `ConsultationRequest` entity
- Add 3 user roles to enum
- Add 3 API endpoints (start, end, active)
- Create 1 EF Core migration
- Seed sample PG Students, Interns
- Optionally add background service

**Frontend**:
- Change 1 line in Investigation Room template (remove hardcoded disable)
- Add duty-cover category dropdown
- Add duty-cover person dropdown (filtered)
- Add duration input field
- Replace Supabase RPC calls with .NET API calls
- Add discussion status banner in Investigation Room
- Add polling for timing updates

**Database**:
- Run 1 migration (5 new columns)
- Add sample staff data (seed or manual insert)

**Total Files to Modify**: ~15 files (10 backend, 5 frontend)

---

## 16. VERIFICATION STATUS

### ✅ VERIFIED

1. Expert Discussion is disabled via hardcoded `true` in Investigation Room template
2. Backend `ConsultationRequest` entity exists with basic fields
3. Backend API endpoints exist (`/send`, `/status`, `/reassign`)
4. Frontend Break Modal has Expert Discussion form (disabled)
5. User entity has Role field with 6 enum values
6. Bio Break uses timestamp-based timing (reference implementation)
7. Database uses PostgreSQL (Render.com managed)
8. EF Core migrations are configured and auto-apply on deploy

### ⚠️ COULD NOT VERIFY

1. **Supabase RPC functions**: Cannot confirm if `get_available_expert_specialists` and `create_expert_discussion_request` exist in Supabase database
   - **Why**: Project uses PostgreSQL + .NET backend, Supabase integration is unclear
   - **Impact**: Frontend Expert Discussion form may fail on specialist retrieval
   
2. **Production migration history**: Cannot check `__EFMigrationsHistory` table in Render.com database
   - **Why**: No direct database access credentials provided
   - **Impact**: Cannot confirm current schema state

3. **Actual staff records**: Cannot verify which users exist in production database beyond seed data
   - **Why**: No production database query executed
   - **Impact**: Cannot confirm if real PG Students, Interns exist

### ❌ NOT VERIFIED (Out of Scope for Phase 1)

1. Frontend build and deployment process
2. Authentication token handling in production
3. Real-time WebSocket/SignalR for discussion notifications
4. Mobile responsiveness of Break Modal UI
5. Performance of polling approach (10-second interval)

---

## 17. CONCLUSION

**Expert Discussion is READY FOR PHASE 2 IMPLEMENTATION** with:

**Strengths**:
- ✅ Solid foundation: Backend API, database entity, status workflow exist
- ✅ Reusable patterns: Bio Break timing implementation can be copied
- ✅ Clear architecture: .NET backend, PostgreSQL database, Angular frontend
- ✅ Existing UI: Break Modal has Expert Discussion form skeleton

**Gaps** (All Addressable in Phase 2):
- ❌ Missing timing fields (5 columns to add)
- ❌ Missing user roles (3 enum values to add)
- ❌ Missing duty-cover concept (2 fields to add)
- ❌ Frontend disabled (1 line to change)
- ❌ Missing APIs (3 endpoints to add)

**Estimated Phase 2 Duration**: 10-11 hours (backend + frontend + testing)

**Risk Level**: **LOW** - All changes are additive (nullable fields, new enum values, new endpoints)

**Recommendation**: **PROCEED WITH PHASE 2** after user approval of this inspection report.

---

**END OF PHASE 1 INSPECTION REPORT**

**STATUS**: ✅ COMPLETE - AWAITING PHASE 2 APPROVAL
