# Expert Discussion - Revised Concurrency Design

**Date**: 2025-01-29  
**Status**: Final revision incorporating cross-role uniqueness

---

## Critical Issue Identified

**Problem**: The previous plan used three separate unique partial indexes:
- `CREATE UNIQUE INDEX ... ON consultation_requests(to_doctor_id) WHERE status='in_consultation' AND ended_at IS NULL`
- `CREATE UNIQUE INDEX ... ON consultation_requests(duty_cover_person_id) WHERE ...`
- `CREATE UNIQUE INDEX ... ON consultation_requests(from_doctor_id) WHERE ...`

**Limitation**: These indexes only prevent duplicates **within each individual column**. They do **NOT** prevent cross-role conflicts:
- Discussion A: User 12 is `FromDoctorId` (requesting doctor)
- Discussion B: User 12 is `ToDoctorId` (consulting doctor)
- **Both pass validation** ❌ (different columns, so no unique constraint violation)

---

## Solution: Normalized Active Assignment Table

### Database Schema

```sql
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

CREATE INDEX IX_ActiveDiscussionAssignments_ConsultationRequestId 
    ON active_discussion_assignments(consultation_request_id);
```

### How It Enforces Cross-Role Uniqueness

The `UNIQUE (user_id)` constraint ensures one row per user **regardless of role**:

| consultation_request_id | user_id | role | Allowed? |
|-------------------------|---------|------|----------|
| req-001 | 12 | requesting_doctor | ✅ First insert |
| req-001 | 45 | consulting_doctor | ✅ Different user |
| req-001 | 78 | duty_cover_person | ✅ Different user |
| req-002 | 12 | consulting_doctor | ❌ **user_id=12 already exists** |
| req-002 | 12 | duty_cover_person | ❌ **user_id=12 already exists** |

**Result**: User 12 cannot be in Discussion A as requesting doctor AND Discussion B as consulting doctor simultaneously.

---

## Implementation Flow

### 1. Request Creation (POST `/api/consultations/send`)

**When**: User creates a consultation request (status = Pending)

**Assignment Acquisition**: None (assignments NOT created yet)

**Validation**:
```csharp
// Check if any of the 3 users are currently assigned to an active discussion
var fromDoctorBusy = await _db.ActiveDiscussionAssignments.AnyAsync(a => a.UserId == fromDoctorIdInt);
var toDoctorBusy = await _db.ActiveDiscussionAssignments.AnyAsync(a => a.UserId == toDoctorIdInt);
var dutyCoverBusy = await _db.ActiveDiscussionAssignments.AnyAsync(a => a.UserId == dutyCoverPersonId);

if (fromDoctorBusy || toDoctorBusy || dutyCoverBusy)
    return Fail("One of the selected persons is currently in another discussion.");
```

**✅ CRITICAL: Pending Requests Do NOT Reserve Users**

The availability checks above are **advisory only** — they provide early feedback but are **not authoritative**. It is possible (and acceptable) for two pending requests to succeed with overlapping participants:

**Example**:
1. User A creates Request 1: Doctor 12 as consulting doctor (Pending) → ✅ **Succeeds**
2. User B creates Request 2: Doctor 12 as duty-cover person (Pending) → ✅ **Succeeds** (no conflict yet)
3. Both requests exist in Pending/Accepted status simultaneously
4. When User A tries to **start** Request 1, assignments are created including `(req-1, 12, 'consulting_doctor')`
5. When User B tries to **start** Request 2, assignment creation fails: `ERROR: duplicate key value violates unique constraint`

**Why This Design?**
- Avoids blocking users during approval workflow (Pending → Accepted)
- Multiple radiologists can request the same expert simultaneously
- Only when discussion **actually starts** (InConsultation) are users reserved
- Prevents "phantom reservations" from abandoned pending requests

**Authoritative Validation**: Only the `/start` endpoint performs authoritative availability validation and atomic assignment acquisition.

---

### 2. Discussion Start (POST `/api/consultations/{requestId}/start`)

**When**: Consulting doctor starts the accepted discussion (Accepted → InConsultation)

**Assignment Acquisition**: Create 3 assignments atomically

**Implementation**:
```csharp
await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

try
{
    // Parse all user IDs
    int fromDoctorIdInt = int.Parse(request.FromDoctorId);
    int toDoctorIdInt = int.Parse(request.ToDoctorId);
    int dutyCoverPersonId = request.DutyCoverPersonId.Value;
    
    // Check availability again (double-check under transaction)
    var anyBusy = await _db.ActiveDiscussionAssignments
        .AnyAsync(a => a.UserId == fromDoctorIdInt || a.UserId == toDoctorIdInt || a.UserId == dutyCoverPersonId);
    if (anyBusy)
    {
        await transaction.RollbackAsync();
        return Fail("One of the selected persons became unavailable.");
    }
    
    // Update discussion status
    request.Status = DiscussionStatus.InConsultation;
    request.StartedAt = DateTime.UtcNow;
    
    // ✅ Atomically acquire assignments for all 3 roles
    var assignments = new[]
    {
        new ActiveDiscussionAssignment { ConsultationRequestId = request.Id, UserId = fromDoctorIdInt, Role = "requesting_doctor" },
        new ActiveDiscussionAssignment { ConsultationRequestId = request.Id, UserId = toDoctorIdInt, Role = "consulting_doctor" },
        new ActiveDiscussionAssignment { ConsultationRequestId = request.Id, UserId = dutyCoverPersonId, Role = "duty_cover_person" }
    };
    
    _db.ActiveDiscussionAssignments.AddRange(assignments);
    
    await _db.SaveChangesAsync();
    await transaction.CommitAsync();
}
catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "40001")
{
    // PostgreSQL serialization failure (Serializable isolation conflict)
    await transaction.RollbackAsync();
    return Fail("A conflicting operation occurred. Please refresh and try again.");
}
catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
{
    // ✅ CORRECTION 3: Unique constraint violation - inspect ConstraintName property
    await transaction.RollbackAsync();
    
    var constraintName = pgEx.ConstraintName ?? "";
    if (constraintName.Equals("uq_activediscussionassignments_userid", StringComparison.OrdinalIgnoreCase))
    {
        return Fail("One of the selected persons became unavailable. Please refresh and try again.");
    }
    
    return Fail("A database constraint was violated. Please contact support.");
}
```

**Race Condition Scenario**:
1. Transaction A starts discussion req-001 (users 12, 45, 78)
2. Transaction B starts discussion req-002 (users 12, 99, 100) **simultaneously**
3. Both transactions acquire Serializable isolation locks
4. Transaction A commits first → 3 assignments inserted successfully
5. Transaction B tries to commit → PostgreSQL detects conflict:
   - Tries to INSERT `(req-002, 12, 'requesting_doctor')`
   - **FAILS**: `user_id=12` already exists (from Transaction A)
   - Throws `Npgsql.NpgsqlException` with SQLSTATE 40001 or unique constraint violation
6. Backend catches exception, rolls back Transaction B, returns user-friendly error

---

### 3. Manual End (POST `/api/consultations/{requestId}/end`)

**When**: Consulting doctor or duty-cover person manually ends the discussion

**Assignment Release**: Delete all 3 assignments atomically **within transaction**

**Implementation**:
```csharp
public async Task<ApiResponse<DiscussionTimingDto>> EndDiscussionAsync(string requestId, ClaimsPrincipal currentUser)
{
    // ✅ CORRECTION 4: Derive user ID from authenticated server-side claims
    // Never trust frontend-supplied user ID for authorization
    if (!int.TryParse(currentUser.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return ApiResponse<DiscussionTimingDto>.Fail("User not authenticated.");
    }
    
    // ✅ CORRECTION 1: Wrap status update and assignment deletion in one transaction
    await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
    
    try
    {
        var request = await _db.ConsultationRequests.FindAsync(requestId);
        if (request == null)
        {
            await transaction.RollbackAsync();
            return Fail("Request not found.");
        }
        
        // ✅ CORRECTION 4: Authorization check using server-side user ID
        // Only consulting doctor OR duty-cover person can end
        if (!int.TryParse(request.ToDoctorId, out var toDoctorIdInt))
        {
            await transaction.RollbackAsync();
            return Fail("Invalid consulting doctor ID.");
        }
        
        bool isConsultingDoctor = toDoctorIdInt == userId;
        bool isDutyCoverPerson = request.DutyCoverPersonId == userId;
        
        if (!isConsultingDoctor && !isDutyCoverPerson)
        {
            await transaction.RollbackAsync();
            return Fail("You are not authorized to end this discussion.");
        }
        
        if (!request.StartedAt.HasValue)
        {
            await transaction.RollbackAsync();
            return Fail("Discussion start time not found.");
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
            // Another request already ended this discussion
            await transaction.RollbackAsync();
            return Fail("Discussion has already been ended.");
        }
        
        // ✅ CORRECTION 1: Delete assignments only after successful status update
        await _db.ActiveDiscussionAssignments
            .Where(a => a.ConsultationRequestId == requestId)
            .ExecuteDeleteAsync();
        
        await transaction.CommitAsync();
        
        var actualDuration = (int)(now - request.StartedAt.Value).TotalMinutes;
        
        return ApiResponse<DiscussionTimingDto>.Ok(new DiscussionTimingDto
        {
            RequestId = requestId,
            Status = "completed",
            StartedAt = request.StartedAt.Value,
            EndedAt = now,
            RequestedDurationMinutes = request.RequestedDurationMinutes ?? 30,
            ActualDurationMinutes = actualDuration,
            MinutesRemaining = 0
        });
    }
    catch (Exception ex)
    {
        // ✅ CORRECTION 1: Rollback restores both status and assignments if any operation fails
        await transaction.RollbackAsync();
        _logger.LogError(ex, "Error ending discussion {RequestId}", requestId);
        throw;
    }
}
```

**SQL Generated**:
```sql
BEGIN;  -- Start transaction

-- Step 1: Conditional UPDATE (atomic check-and-set)
UPDATE consultation_requests
SET status = 'completed', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE id = 'req-001' AND status = 'in_consultation';  
-- ✅ Returns affected_rows = 1 if still InConsultation, 0 if already Completed

-- Step 2: Delete all assignments ONLY if UPDATE succeeded (checked by affectedRows == 0)
DELETE FROM active_discussion_assignments
WHERE consultation_request_id = 'req-001';
-- This releases users 12, 45, and 78

COMMIT;  -- Both operations succeed or both rollback
```

**✅ CORRECTION 1: Concurrent Manual End Protection**:

**Scenario**: Two authorized users (consulting doctor and duty-cover person) simultaneously try to end the same discussion.

**Without Conditional Update (In-Memory Check) ❌**:
1. User A reads `request.Status` → `InConsultation`
2. User B reads `request.Status` → `InConsultation`
3. User A updates status to `Completed`, deletes assignments, commits → Success
4. User B updates status to `Completed`, deletes assignments, commits → Success ❌ (both report success)

**With Conditional Database Update ✅**:
1. User A executes `ExecuteUpdateAsync` with `WHERE Status == InConsultation` → `affectedRows = 1`
2. User A deletes assignments, commits → Success
3. User B executes `ExecuteUpdateAsync` with `WHERE Status == InConsultation` → `affectedRows = 0` (status already Completed)
4. User B checks `affectedRows == 0`, rolls back, returns "Discussion has already been ended" → Correctly reports failure

**Key Benefit**: Database performs atomic check-and-set operation, only one request successfully transitions status.

---

### 4. Automatic Completion (Hosted Service)

**When**: Background service checks every minute for expired discussions

**Assignment Release**: Delete all assignments for expired discussions atomically **within transaction**

**Implementation**:
```csharp
private async Task AutoCompleteExpiredDiscussionsAsync()
{
    using var scope = _serviceProvider.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();
    
    // ✅ CORRECTION 2: Execute discussion completion and assignment deletion in ONE transaction
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);
    
    try
    {
        var now = DateTime.UtcNow;
        
        // ✅ CORRECTION 2: Use PostgreSQL UPDATE ... RETURNING to capture exact completed IDs
        // This eliminates race condition where manual end completes discussion between SELECT and UPDATE
        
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
            // No expired discussions found, or all were manually completed
            await transaction.RollbackAsync();
            return;
        }
        
        // ✅ CORRECTION 2: Delete assignments ONLY for exact IDs returned by UPDATE
        // This prevents deleting assignments for discussions completed by concurrent manual end
        var deletedAssignments = await db.ActiveDiscussionAssignments
            .Where(a => completedIds.Contains(a.ConsultationRequestId))
            .ExecuteDeleteAsync();
        
        // Commit both operations atomically
        await transaction.CommitAsync();
        
        _logger.LogInformation(
            "Auto-completed {DiscussionCount} expired discussions, released {AssignmentCount} assignments",
            completedIds.Count, deletedAssignments);
    }
    catch (Exception ex)
    {
        // ✅ CORRECTION 2: Rollback restores both status and assignments if any operation fails
        await transaction.RollbackAsync();
        _logger.LogError(ex, "Error auto-completing expired discussions, transaction rolled back");
    }
}
```

**Key Properties**:
- ✅ **Single transaction**: Both UPDATE and DELETE wrapped in one transaction
- ✅ **UPDATE RETURNING**: PostgreSQL atomically returns IDs of successfully completed discussions
- ✅ **Orphan-proof**: Only assignments for discussions actually completed by this UPDATE are deleted
- ✅ **Idempotent**: If manual end completes first, UPDATE finds 0 rows and returns empty list
- ✅ **Concurrent-safe**: Multiple backend instances can run simultaneously without deleting wrong assignments

**✅ CORRECTION 2: Why UPDATE RETURNING Is Critical**:

**Problem with Pre-Select Approach ❌**:
```csharp
// Step 1: SELECT expired discussion IDs
var expiredIds = await db.ConsultationRequests
    .Where(r => r.Status == InConsultation && IsExpired(r))
    .Select(r => r.Id)
    .ToListAsync();  // Returns ["req-001", "req-002"]

// ⏱️ TIME PASSES - Manual end completes req-001 here

// Step 2: UPDATE using pre-selected IDs with conditional WHERE
var affectedRows = await db.ConsultationRequests
    .Where(r => expiredIds.Contains(r.Id) && r.Status == InConsultation)
    .ExecuteUpdateAsync(...);  // Updates only req-002 (1 row affected)

// Step 3: DELETE using pre-selected IDs
await db.ActiveDiscussionAssignments
    .Where(a => expiredIds.Contains(a.ConsultationRequestId))
    .ExecuteDeleteAsync();  
// ❌ DELETES BOTH req-001 and req-002 assignments!
// req-001 was manually ended, its assignments were already deleted
// This creates inconsistency or orphans active discussion state
```

**Solution with UPDATE RETURNING ✅**:
```csharp
// Step 1: UPDATE with RETURNING - captures EXACT IDs successfully updated
var completedIds = await db.Database.SqlQueryRaw<string>(@"
    UPDATE consultation_requests
    SET status = 'completed', ended_at = @p0, updated_at = @p0
    WHERE status = 'in_consultation'
      AND started_at + (requested_duration_minutes || ' minutes')::INTERVAL <= @p0
    RETURNING id", now).ToListAsync();  
// Returns ["req-002"] only (req-001 already completed)

// Step 2: DELETE using exact returned IDs
await db.ActiveDiscussionAssignments
    .Where(a => completedIds.Contains(a.ConsultationRequestId))
    .ExecuteDeleteAsync();  
// ✅ Deletes only req-002 assignments (matches updated discussions)
```

**Key Benefit**: UPDATE RETURNING guarantees assignment deletion matches successfully completed discussions, even under concurrent manual end operations.

**Concurrent Manual and Auto-Complete Scenario**:
1. Discussion 1 expires at 14:30:00
2. Hosted Service A (Backend Instance 1) starts transaction at 14:30:01
3. Manual End request arrives at 14:30:02, starts transaction
4. Manual End updates status to `'completed'`, deletes assignments, commits at 14:30:03
5. Hosted Service A tries to execute UPDATE at 14:30:04
6. WHERE clause check fails: `status ≠ 'in_consultation'` (manual end already set it to `'completed'`)
7. `affectedRows = 0`, hosted service rolls back and exits
8. **Result**: Discussion completed exactly once, zero orphaned assignments

---

## Handling PostgreSQL Exceptions

### SQLSTATE 40001: Serialization Failure

**When It Occurs**: Two transactions with Serializable isolation conflict

**Example**:
```
Transaction A: Reads active_discussion_assignments for User 12 → not found
Transaction B: Reads active_discussion_assignments for User 12 → not found
Transaction A: Inserts assignment for User 12 → commits
Transaction B: Tries to commit → PostgreSQL detects conflict → throws SQLSTATE 40001
```

**✅ CORRECTION 3: Handling with Proper Exception Type and Constraint Name Matching**:
```csharp
catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "40001")
{
    // PostgreSQL serialization failure (Serializable isolation conflict)
    await transaction.RollbackAsync();
    _logger.LogWarning(pgEx, "Serialization failure in StartDiscussionAsync for request {RequestId}", requestId);
    return ApiResponse<DiscussionTimingDto>.Fail("A conflicting operation occurred. Please try again.");
}
catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
{
    // ✅ CORRECTION 3: Use PostgresException (not NpgsqlException) and inspect ConstraintName property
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
```

**❌ WRONG Approaches**:
```csharp
// WRONG 1: Using NpgsqlException instead of PostgresException
catch (Npgsql.NpgsqlException pgEx) when (pgEx.SqlState == "23505")  // ❌ Wrong type

// WRONG 2: Using .Contains() with uppercase constraint name
if (constraintName.Contains("UQ_ActiveDiscussionAssignments_UserId"))  // ❌ Won't match

// WRONG 3: Parsing exception message string
if (ex.InnerException?.Message?.Contains("UQ_ActiveDiscussionAssignments_UserId") == true)  // ❌ Fragile

// WRONG 4: Not using StringComparison.OrdinalIgnoreCase
if (constraintName == "uq_activediscussionassignments_userid")  // ❌ Case-sensitive, works but less robust
```

**✅ CORRECT Approach**:
1. Use `Npgsql.PostgresException` (not `NpgsqlException`)
2. Check `pgEx.SqlState` property (e.g., `"23505"` for unique constraint, `"40001"` for serialization failure)
3. Inspect `pgEx.ConstraintName` property (not exception message)
4. Use lowercase constraint name matching with `StringComparison.OrdinalIgnoreCase` (PostgreSQL folds to lowercase)

**Why PostgreSQL Identifier Folding Matters**:
```sql
-- Entity Framework generates:
CREATE UNIQUE INDEX "UQ_ActiveDiscussionAssignments_UserId" ON active_discussion_assignments(user_id);

-- PostgreSQL stores as (unquoted identifiers folded to lowercase):
uq_activediscussionassignments_userid

-- Exception metadata returns:
pgEx.ConstraintName = "uq_activediscussionassignments_userid"
```
DETAIL:  Key (user_id)=(12) already exists.
```

**✅ CORRECTION: Inspect Actual Constraint Name from PostgreSQL Exception Metadata**

**WRONG (string matching on InnerException.Message)**:
```csharp
// ❌ Fragile: Relies on exception message format
if (ex.InnerException?.Message?.Contains("UQ_ActiveDiscussionAssignments_UserId") == true)
```

**CORRECT (inspect PostgreSQL exception metadata)**:
```csharp
catch (Npgsql.NpgsqlException pgEx) when (pgEx.SqlState == "23505")
{
    await transaction.RollbackAsync();
    
    // ✅ Inspect actual constraint name from PostgreSQL exception metadata
    var constraintName = pgEx.ConstraintName ?? "";
    if (constraintName.Contains("UQ_ActiveDiscussionAssignments_UserId"))
    {
        _logger.LogWarning(pgEx, "Unique constraint violation on user_id");
        return ApiResponse<...>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
    }
    
    // Handle other unique constraints
    _logger.LogError(pgEx, "Unexpected unique constraint violation: {ConstraintName}", constraintName);
    return ApiResponse<...>.Fail("A database constraint was violated. Please contact support.");
}
```

**Key Difference**:
- `pgEx.SqlState` → PostgreSQL error code (reliable)
- `pgEx.ConstraintName` → Actual constraint name from database (reliable)
- `ex.InnerException?.Message` → Human-readable message (fragile, locale-dependent)

---

## Testing Cross-Role Uniqueness

### Test 35: Same User, Different Roles (Most Critical)

**Setup**:
1. Create Discussion A with User 12 as `FromDoctorId` (requesting doctor)
2. Accept Discussion A
3. Start Discussion A → 3 assignments created including `(req-A, 12, 'requesting_doctor')`

**Test**:
1. User B creates Discussion B with User 12 as `ToDoctorId` (consulting doctor)
2. Accept Discussion B
3. Try to start Discussion B → attempts to insert `(req-B, 12, 'consulting_doctor')`

**Expected Result**:
- PostgreSQL rejects with unique constraint violation on `user_id=12`
- Backend catches exception
- Returns error: "One of the selected persons became unavailable. Please refresh and try again."
- Discussion B remains in Accepted status (not InConsultation)

**Verification**:
```sql
-- Check active_discussion_assignments table
SELECT * FROM active_discussion_assignments WHERE user_id = 12;
-- Should show ONLY ONE row: (req-A, 12, 'requesting_doctor')
-- req-B should NOT have any assignments
```

---

### Test 36: Atomic Assignment Acquisition

**Setup**: None

**Test**:
1. Create Discussion A with users 12, 45, 78
2. Accept Discussion A
3. **Simulate failure**: Modify code to throw exception AFTER inserting 2 assignments but BEFORE inserting 3rd

**Expected Result**:
- Transaction rolls back
- **Zero** assignments inserted (not 2 out of 3)
- Database remains consistent

**Verification**:
```sql
SELECT * FROM active_discussion_assignments WHERE consultation_request_id = 'req-A';
-- Should return 0 rows (all-or-nothing)
```

---

### Test 37: Atomic Assignment Release

**Setup**:
1. Create and start Discussion A (3 assignments exist)

**Test**:
1. End Discussion A (manual or auto-complete)

**Expected Result**:
- **All 3** assignments deleted in single atomic operation
- Discussion status = Completed
- Users 12, 45, 78 immediately available for new discussions

**Verification**:
```sql
SELECT * FROM active_discussion_assignments WHERE consultation_request_id = 'req-A';
-- Should return 0 rows

SELECT status, ended_at FROM consultation_requests WHERE id = 'req-A';
-- status = 'completed', ended_at = <timestamp>
```

---

## Summary: 5-Point Specification

### 1. How the constraint handles all three roles

**Answer**: The `UNIQUE (user_id)` constraint on `active_discussion_assignments` table ensures **one row per user regardless of role**. Since every active discussion creates exactly 3 rows (one per role), and the constraint prevents duplicate `user_id`, a user cannot occupy multiple roles across different active discussions.

---

### 2. How request creation and discussion start acquire and release assignments

**Request Creation (Pending status)**:
- **Acquire**: None (assignments NOT created)
- **Release**: N/A
- **Check**: Query `active_discussion_assignments` to verify no users are busy

**Discussion Start (Accepted → InConsultation)**:
- **Acquire**: Insert 3 assignments atomically in Serializable transaction
- **Release**: N/A
- **Protection**: Unique constraint + Serializable isolation prevent race conditions

**Discussion End (Manual or Auto-Complete)**:
- **Acquire**: N/A
- **Release**: `ExecuteDeleteAsync()` removes all 3 assignments atomically

---

### 3. How PostgreSQL serialization failures and unique violations are handled safely

**Serialization Failures (SQLSTATE 40001)**:
```csharp
catch (Npgsql.NpgsqlException pgEx) when (pgEx.SqlState == "40001")
{
    await transaction.RollbackAsync();
    return Fail("A conflicting operation occurred. Please refresh and try again.");
}
```

**Unique Constraint Violations (SQLSTATE 23505)**:
```csharp
catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
{
    // ✅ CORRECTION 3: Inspect ConstraintName property, not exception message
    await transaction.RollbackAsync();
    
    var constraintName = pgEx.ConstraintName ?? "";
    if (constraintName.Equals("uq_activediscussionassignments_userid", StringComparison.OrdinalIgnoreCase))
    {
        return Fail("One of the selected persons became unavailable. Please refresh and try again.");
    }
    
    return Fail("A database constraint was violated. Please contact support.");
}
```

**Safety**: Both exceptions cause transaction rollback → database remains consistent → user receives clear error message → can refresh and retry.

---

### 4. How manual and automatic completion release active assignments atomically

**Manual End**:
```csharp
await _db.ActiveDiscussionAssignments
    .Where(a => a.ConsultationRequestId == requestId)
    .ExecuteDeleteAsync();
```
Generates:
```sql
DELETE FROM active_discussion_assignments WHERE consultation_request_id = 'req-001';
```
**Atomic**: Single SQL DELETE statement removes all 3 assignments in one operation.

**Automatic Completion** (Hosted Service):
```csharp
var expiredRequestIds = await db.ConsultationRequests
    .Where(r => /* expired criteria */)
    .Select(r => r.Id)
    .ToListAsync();

await db.ActiveDiscussionAssignments
    .Where(a => expiredRequestIds.Contains(a.ConsultationRequestId))
    .ExecuteDeleteAsync();
```
Generates:
```sql
DELETE FROM active_discussion_assignments 
WHERE consultation_request_id IN ('req-001', 'req-002', 'req-003');
```
**Atomic**: Single SQL DELETE statement removes all assignments for all expired discussions.

---

### 5. Tests where the same user is assigned across different roles in simultaneous requests

**Test Scenarios Added**:

- **Test 35**: Discussion A has User 12 as FromDoctorId (requesting). Try to create Discussion B with User 12 as ToDoctorId (consulting) → Blocked by unique constraint

- **Test 36**: Discussion A has User 12 as ToDoctorId (consulting). Try to create Discussion B with User 12 as DutyCoverPersonId → Blocked by unique constraint

- **Test 37**: Discussion A has User 12 as DutyCoverPersonId. Try to create Discussion B with User 12 as FromDoctorId → Blocked by unique constraint

- **Test 38**: Two transactions simultaneously try to start discussions involving the same user in different roles → First commits, second fails with serialization failure or unique constraint violation

- **Test 39**: Verify assignment acquisition atomicity (all 3 or none)

- **Test 40**: Verify manual end releases all 3 assignments atomically

- **Test 41**: Verify auto-complete releases all 3 assignments atomically

- **Test 42**: Delete consultation_request → CASCADE deletes associated assignments automatically

---

**END OF REVISED CONCURRENCY DESIGN**
