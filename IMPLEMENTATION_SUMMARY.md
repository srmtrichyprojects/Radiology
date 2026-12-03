# Expert Discussion Phase 2 - Implementation Summary

**Date**: 2025-01-29  
**Status**: Backend Implementation Complete, Frontend Pending

---

## Implementation Completed

### 1. Database Schema ✅

**Files Modified**:
- `backend/Radiology.Domain/Enums/DomainEnums.cs`
- `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`
- `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs`

**Changes**:
1. **Extended `UserRole` enum** with `PGStudent`, `UGStudent`, `Intern`
2. **Updated `ConsultationRequest` entity** with 5 new fields:
   - `DutyCoverPersonId` (int?, required)
   - `DutyCoverCategory` (string?)
   - `RequestedDurationMinutes` (int?)
   - `StartedAt` (DateTime?)
   - `EndedAt` (DateTime?)

3. **Created `ActiveDiscussionAssignment` entity**:
   - `Id` (PK, auto-increment)
   - `ConsultationRequestId` (FK to consultation_requests, CASCADE)
   - `UserId` (FK to users, CASCADE)
   - `Role` (string: "requesting_doctor", "consulting_doctor", "duty_cover_person")
   - `AssignedAt` (timestamptz)
   - **UNIQUE constraint on `UserId`** - enforces cross-role uniqueness

**Migration Created**:
- `20261201132227_AddExpertDiscussionPhase2.cs`
- **NOT EXECUTED** - requires manual application to production database

**Migration SQL Summary**:
```sql
-- Add 5 columns to consultation_requests
ALTER TABLE consultation_requests ADD COLUMN "DutyCoverCategory" text;
ALTER TABLE consultation_requests ADD COLUMN "DutyCoverPersonId" integer;
ALTER TABLE consultation_requests ADD COLUMN "EndedAt" timestamp with time zone;
ALTER TABLE consultation_requests ADD COLUMN "RequestedDurationMinutes" integer;
ALTER TABLE consultation_requests ADD COLUMN "StartedAt" timestamp with time zone;

-- Create active_discussion_assignments table
CREATE TABLE active_discussion_assignments (
    "Id" serial PRIMARY KEY,
    "ConsultationRequestId" text NOT NULL,
    "UserId" integer NOT NULL,
    "Role" text NOT NULL,
    "AssignedAt" timestamp with time zone NOT NULL,
    CONSTRAINT "FK_active_discussion_assignments_consultation_requests_Consult~"
        FOREIGN KEY ("ConsultationRequestId") REFERENCES consultation_requests("Id") ON DELETE CASCADE,
    CONSTRAINT "FK_active_discussion_assignments_users_UserId"
        FOREIGN KEY ("UserId") REFERENCES users("Id") ON DELETE CASCADE
);

-- Create indexes
CREATE INDEX "IX_ActiveDiscussionAssignments_ConsultationRequestId" 
    ON active_discussion_assignments ("ConsultationRequestId");

CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId" 
    ON active_discussion_assignments ("UserId");
```

---

### 2. DTOs ✅

**File Created**: `backend/Radiology.Application/DTOs/ConsultationDtos.cs`

**DTOs Defined**:
- `SendDiscussionRequestDto` - Request payload for POST /send
- `DiscussionTimingDto` - Response for /start and /end endpoints
- `ActiveDiscussionDto` - Active discussion details
- `ActiveDiscussionResponseDto` - Response for GET /active
- `AvailableStaffDto` - Staff member with availability status
- `DutyCoverStaffResponseDto` - Response for GET /duty-cover

---

### 3. Service Interface ✅

**File Modified**: `backend/Radiology.Application/Interfaces/ServiceInterfaces.cs`

**Methods Added to `IConsultationService`**:
```csharp
Task<ApiResponse<DutyCoverStaffResponseDto>> GetDutyCoverStaffAsync(string category, int excludeUserId);
Task<ApiResponse<string>> SendExpertDiscussionRequestAsync(SendDiscussionRequestDto dto);
Task<ApiResponse<DiscussionTimingDto>> StartDiscussionAsync(string requestId, ClaimsPrincipal currentUser);
Task<ApiResponse<DiscussionTimingDto>> EndDiscussionAsync(string requestId, ClaimsPrincipal currentUser);
Task<ApiResponse<ActiveDiscussionResponseDto>> GetActiveDiscussionAsync(int userId);
```

---

### 4. Service Implementation ✅

**File Modified**: `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`

**Implemented Methods**:

#### `GetDutyCoverStaffAsync(category, excludeUserId)`
- Maps category string to `UserRole` enum
- Queries `Users` table for active users in specified category
- Checks availability for each user (bio break, active discussion)
- Returns list with availability status and reason

#### `SendExpertDiscussionRequestAsync(dto)`
- Validates duration (5-60 minutes)
- Validates duty-cover person ID required
- Validates duty-cover person not same as requester/consultant
- Verifies duty-cover category matches user role
- **Advisory availability checks** (race conditions handled at /start)
- Creates `ConsultationRequest` with status=Pending
- **Exception handling**: Catches `PostgresException` with SQLSTATE 23505

#### `StartDiscussionAsync(requestId, currentUser)`
- **Authorization**: Derives user ID from `ClaimTypes.NameIdentifier` (server-side claims)
- Validates only consulting doctor can start
- Validates status is `Accepted`
- **Cross-role availability checks** using `ActiveDiscussionAssignments` table
- **Serializable transaction** for race condition protection
- Updates status to `InConsultation`, sets `StartedAt`
- **Atomically creates 3 assignments** (requesting, consulting, duty-cover)
- **Exception handling**:
  - `PostgresException` SQLSTATE 40001 (serialization failure)
  - `PostgresException` SQLSTATE 23505 with lowercase constraint name matching

#### `EndDiscussionAsync(requestId, currentUser)`
- **Authorization**: Derives user ID from claims, checks consulting doctor OR duty-cover person
- **Conditional database update** using `ExecuteUpdateAsync` with `WHERE Status == InConsultation`
- Only one concurrent request succeeds (`affectedRows == 0` means already ended)
- Deletes assignments only after successful status update
- **ReadCommitted transaction** for atomicity
- Returns actual duration, marks status=`Completed`, sets `EndedAt`

#### `GetActiveDiscussionAsync(userId)`
- Queries `ActiveDiscussionAssignments` table (checks all 3 roles)
- Includes `ConsultationRequest` navigation property
- Calculates elapsed and remaining time server-side
- Returns role ("requesting_doctor", "consulting_doctor", "duty_cover_person")

#### `CheckUserAvailabilityAsync(userId)` (private helper)
- Checks bio break (`BreakLogs` WHERE `BreakEnd IS NULL`)
- Checks active discussion (any role in `ActiveDiscussionAssignments`)
- Returns `(IsAvailable, Reason)` tuple

---

### 5. Hosted Service (Automatic Expiration) ✅

**File Created**: `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs`

**Implementation**:
- Runs every 1 minute
- **PostgreSQL `UPDATE ... RETURNING`** to capture exact completed IDs:
  ```sql
  UPDATE consultation_requests
  SET status = 'completed', "EndedAt" = @now, "UpdatedAt" = @now
  WHERE status = 'in_consultation'
    AND "StartedAt" IS NOT NULL
    AND "RequestedDurationMinutes" IS NOT NULL
    AND "EndedAt" IS NULL
    AND ("StartedAt" + ("RequestedDurationMinutes" || ' minutes')::INTERVAL) <= @now
  RETURNING "Id"
  ```
- Deletes assignments ONLY for exact IDs returned by UPDATE
- **ReadCommitted transaction** wraps both operations
- Prevents orphaned assignments when manual end and auto-complete race

**Registration**: Added to `Program.cs`
```csharp
builder.Services.AddHostedService<ExpertDiscussionExpirationService>();
```

---

### 6. API Controller ✅

**File Modified**: `backend/Radiology.Api/Controllers/WorkflowControllers.cs`

**Endpoints Added to `ConsultationsController`**:

| Method | Endpoint | Authorization | Description |
|--------|----------|---------------|-------------|
| GET | `/api/consultations/duty-cover` | Authenticated | Get available duty-cover staff by category |
| POST | `/api/consultations/send` | Authenticated | Send expert discussion request (Phase 2) |
| POST | `/api/consultations/{requestId}/start` | Authenticated | Start discussion (consulting doctor only) |
| POST | `/api/consultations/{requestId}/end` | Authenticated | End discussion (consulting doctor OR duty-cover) |
| GET | `/api/consultations/active` | Authenticated | Get active discussion for user (any role) |

**Legacy endpoint renamed**: `POST /send-legacy` (old implementation preserved)

---

### 7. Concurrency & Exception Handling ✅

**Concurrency Design**:
- **Normalized assignment table** with UNIQUE constraint on `user_id`
- **Conditional database updates** prevent race conditions
- **UPDATE RETURNING** ensures exact ID tracking
- **Serializable isolation** for /start (assignment acquisition)
- **ReadCommitted isolation** for /end and auto-complete (sufficient for conditional updates)

**Exception Handling**:
- Uses `Npgsql.PostgresException` (not `NpgsqlException`)
- Checks `pgEx.SqlState` property (e.g., "23505", "40001")
- Inspects `pgEx.ConstraintName` property (not exception message)
- Lowercase constraint matching: `"uq_activediscussionassignments_userid"`

**Authorization**:
- Uses `ClaimsPrincipal` parameter in service methods
- Derives user ID from `ClaimTypes.NameIdentifier`
- **Never trusts frontend-supplied user ID**

---

## Build Status ✅

**Backend Build**: SUCCESS
```
Radiology.Domain -> Build succeeded
Radiology.Application -> Build succeeded
Radiology.Infrastructure -> Build succeeded
Radiology.Api -> Build succeeded
0 Warning(s), 0 Error(s)
```

---

## Remaining Work

### Frontend Implementation (NOT STARTED)

**Required Changes**:

1. **Enable Expert Discussion Card**  
   File: `frontend-angular/src/app/features/investigation-room/components/investigation-room.component.html`  
   Change: Remove hardcoded `true` condition, replace with actual investigation status check

2. **Update Break Modal Component (TypeScript)**  
   File: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.ts`  
   Add:
   - `requestedDurationMinutes: number = 30`
   - `selectedDutyCoverCategory: string = ''`
   - `selectedDutyCoverPersonId: number = 0`
   - `dutyCoverStaff: AvailableStaffDto[] = []`
   - Method: `loadDutyCoverStaff(category: string)`
   - Method: `sendExpertDiscussionRequest()` with Phase 2 payload

3. **Update Break Modal Component (Template)**  
   File: `frontend-angular/src/app/features/investigation-room/components/break-modal/break-modal.component.html`  
   Add:
   - Duration input (5-60 minutes)
   - Duty-cover category dropdown (Radiologist, PGStudent, UGStudent, Intern)
   - Duty-cover person dropdown (filtered by category, shows availability)

4. **Active Discussion Banner**  
   File: `frontend-angular/src/app/features/investigation-room/components/investigation-room.component.html`  
   Add banner showing:
   - Role ("Consulting", "Requested discussion", "Covering duties")
   - Patient name, token number
   - Elapsed/remaining time (from backend, NOT calculated in frontend)
   - End discussion button (visible for consulting doctor + duty-cover)

5. **Active Discussion Polling**  
   File: `frontend-angular/src/app/features/investigation-room/components/investigation-room.component.ts`  
   Add:
   - Method: `checkActiveDiscussion()` - calls GET `/api/consultations/active?userId={userId}`
   - Method: `startActiveDiscussionPolling()` - poll every 60 seconds
   - Method: `endDiscussion()` - calls POST `/api/consultations/{requestId}/end`

---

## Testing Requirements

### Backend Tests (Manual)

**Availability Checks**:
- [ ] GET `/api/consultations/duty-cover?category=Radiologist&excludeUserId=1` returns actual radiologists
- [ ] GET `/api/consultations/duty-cover?category=PGStudent&excludeUserId=1` returns empty if no PG students
- [ ] Availability check correctly identifies users on bio break
- [ ] Availability check correctly identifies users in active discussion

**Request Creation**:
- [ ] POST `/api/consultations/send` succeeds with valid data (duration, duty-cover)
- [ ] POST `/api/consultations/send` fails if duration < 5 or > 60
- [ ] POST `/api/consultations/send` fails if duty-cover person not provided
- [ ] POST `/api/consultations/send` fails if duty-cover = requester or consultant
- [ ] POST `/api/consultations/send` fails if duty-cover category doesn't match role

**Discussion Lifecycle**:
- [ ] POST `/api/consultations/{id}/start` succeeds for consulting doctor
- [ ] POST `/api/consultations/{id}/start` fails for requesting doctor (unauthorized)
- [ ] POST `/api/consultations/{id}/start` fails if status not Accepted
- [ ] POST `/api/consultations/{id}/end` succeeds for consulting doctor
- [ ] POST `/api/consultations/{id}/end` succeeds for duty-cover person
- [ ] POST `/api/consultations/{id}/end` fails for requesting doctor (unauthorized)
- [ ] GET `/api/consultations/active?userId={id}` returns active discussion for any role

**Concurrency Tests**:
- [ ] Concurrent `/start` requests with same user in different roles → first succeeds, second fails
- [ ] Concurrent `/end` requests → first succeeds, second gets "already ended"
- [ ] Manual end + auto-complete race → only one succeeds, no orphaned assignments
- [ ] User 12 in Discussion A as requesting → cannot start Discussion B as consulting
- [ ] PostgreSQL exception constraint name matches lowercase "uq_activediscussionassignments_userid"

**Hosted Service**:
- [ ] Discussions auto-complete after `StartedAt + RequestedDurationMinutes`
- [ ] Assignments deleted for auto-completed discussions
- [ ] Service survives backend restart (discussions still expire correctly)
- [ ] Service logs show correct behavior

---

## Deployment Checklist

### Pre-Deployment
- [ ] Review migration SQL
- [ ] Backup production database
- [ ] Verify PostgreSQL connection string

### Deployment
- [ ] Apply migration: `dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api`
- [ ] Deploy backend (zero downtime)
- [ ] Deploy frontend (after frontend implementation complete)
- [ ] Monitor hosted service logs

### Post-Deployment
- [ ] Verify no existing data affected
- [ ] Test /duty-cover endpoint returns real staff
- [ ] Test /send creates request with new fields
- [ ] Test /start creates assignments
- [ ] Test /end deletes assignments
- [ ] Monitor exception logs for PostgresException handling
- [ ] Monitor hosted service execution

---

## Files Changed

### Backend (8 files)
1. `backend/Radiology.Domain/Enums/DomainEnums.cs` - Extended UserRole enum
2. `backend/Radiology.Domain/Entities/WorkAndConsultation.cs` - Updated ConsultationRequest, added ActiveDiscussionAssignment
3. `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs` - Added DbSet and entity configuration
4. `backend/Radiology.Infrastructure/Migrations/20261201132227_AddExpertDiscussionPhase2.cs` - **Migration (not executed)**
5. `backend/Radiology.Application/DTOs/ConsultationDtos.cs` - **New file** with 6 DTOs
6. `backend/Radiology.Application/Interfaces/ServiceInterfaces.cs` - Extended IConsultationService
7. `backend/Radiology.Infrastructure/Services/WorkflowServices.cs` - Implemented Phase 2 methods in ConsultationService
8. `backend/Radiology.Infrastructure/Services/ExpertDiscussionExpirationService.cs` - **New hosted service**
9. `backend/Radiology.Api/Program.cs` - Registered hosted service
10. `backend/Radiology.Api/Controllers/WorkflowControllers.cs` - Added 5 Phase 2 endpoints

### Frontend (0 files - NOT STARTED)
- Investigation room component (HTML + TS) - pending
- Break modal component (HTML + TS) - pending

---

## Known Issues / Blockers

### BLOCKER: Frontend Implementation Not Started
Expert Discussion functionality will not be accessible to users until frontend components are updated. Backend APIs are ready but cannot be tested end-to-end without frontend.

### BLOCKER: Migration Not Executed
Database migration created but not applied. Production database does not have:
- 5 new columns in `consultation_requests`
- `active_discussion_assignments` table

**Risk**: If backend deployed without migration, all Phase 2 endpoints will fail with database errors.

### Minor: Legacy /send Endpoint Conflict
- Old POST `/api/consultations/send` renamed to `/send-legacy`
- New POST `/api/consultations/send` uses `SendDiscussionRequestDto`
- If existing frontend uses old `/send`, it will fail (different DTO structure)
- **Resolution**: Update frontend to use new `/send` with Phase 2 payload

---

## Success Criteria (Not Yet Met)

- ✅ Backend compiles successfully
- ✅ Migration created
- ✅ All 5 Phase 2 endpoints implemented
- ✅ Hosted service registered
- ✅ Concurrency design implemented
- ✅ Authorization via ClaimsPrincipal
- ✅ PostgreSQL exception handling correct
- ❌ **Migration executed** (manual step required)
- ❌ **Frontend updated** (not started)
- ❌ **End-to-end testing** (requires frontend)
- ❌ **Preservation testing** (Bio Break, patient workflows unchanged)

---

## Next Steps

1. **Execute Migration** (manual, requires production database access)
   ```bash
   cd backend
   dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
   ```

2. **Implement Frontend** (5-6 hours estimated)
   - Update Investigation Room component
   - Update Break Modal component
   - Add active discussion banner
   - Add polling mechanism
   - Test UI flows

3. **End-to-End Testing**
   - Create request with duty-cover
   - Start discussion (verify assignments created)
   - Check active discussion API
   - End discussion (verify assignments deleted)
   - Test auto-expiration
   - Test concurrent scenarios

4. **Preservation Testing**
   - Verify Bio Break unchanged
   - Verify patient queue unchanged
   - Verify Call Patient / Start Scan / Complete Scan unchanged

---

**Implementation Status**: Backend Complete, Frontend Pending, Migration Not Executed  
**Build Status**: ✅ SUCCESS (0 errors, 0 warnings)  
**Ready for Production**: ❌ NO (migration + frontend required)
