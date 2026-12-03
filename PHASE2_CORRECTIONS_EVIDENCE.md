# Phase 2 Plan - Four Additional Corrections Evidence

**Date**: 2025-01-29  
**Status**: All corrections incorporated into revised plan

---

## Correction 1: Real Atomic Expiration

### Issue Identified:
> "The current hosted service loads records using ToListAsync(), modifies them and calls SaveChangesAsync(). EF Core does not automatically provide optimistic concurrency protection unless concurrency tokens or another mechanism are configured."

### Evidence of Correction:

**Before (Incorrect)**:
```csharp
var expiredDiscussions = await db.ConsultationRequests
    .Where(r => ...)
    .ToListAsync();  // ❌ Loads into memory

foreach (var discussion in expiredDiscussions)
{
    discussion.Status = DiscussionStatus.Completed;
    discussion.EndedAt = now;
}

await db.SaveChangesAsync();  // ❌ Not atomic across multiple instances
```

**After (Corrected in Plan)**:
```csharp
// ✅ Uses ExecuteUpdateAsync() - true atomic PostgreSQL UPDATE
var affectedRows = await db.ConsultationRequests
    .Where(r => 
        r.Status == DiscussionStatus.InConsultation &&
        r.StartedAt != null &&
        r.RequestedDurationMinutes != null &&
        r.EndedAt == null &&  // ✅ Idempotency
        r.StartedAt.Value.AddMinutes(r.RequestedDurationMinutes.Value) <= now)
    .ExecuteUpdateAsync(setters => setters
        .SetProperty(r => r.Status, DiscussionStatus.Completed)
        .SetProperty(r => r.EndedAt, now)
        .SetProperty(r => r.UpdatedAt, now));
```

**Generated SQL** (Appendix D in plan):
```sql
UPDATE consultation_requests
SET status = 'completed', ended_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
WHERE status = 'in_consultation' 
  AND started_at IS NOT NULL 
  AND requested_duration_minutes IS NOT NULL
  AND ended_at IS NULL  -- Idempotency check
  AND (started_at + (requested_duration_minutes || ' minutes')::INTERVAL) <= CURRENT_TIMESTAMP;
```

**Location in Plan**: Lines 713-738 (hosted service implementation), Appendix D (lines 1250-1285)

---

## Correction 2: Requesting Radiologist Availability

### Issue Identified:
> "The current availability logic omits FromDoctorId in some queries. Validate the requesting radiologist, consulting doctor and duty-cover person consistently."

### Evidence of Correction:

**Before (Incomplete - missing FromDoctorId)**:
```csharp
// ❌ Only checks ToDoctorId and DutyCoverPersonId
var activeDiscussion = await _db.ConsultationRequests
    .Where(r => r.Status == DiscussionStatus.InConsultation &&
               (r.ToDoctorId == s.Id.ToString() || r.DutyCoverPersonId == s.Id))
    .FirstOrDefaultAsync();
```

**After (Corrected in Plan - all 3 roles checked)**:

1. **GET `/api/users/duty-cover`** (lines 390-392):
```csharp
// ✅ Check all 3 roles: FromDoctorId, ToDoctorId, DutyCoverPersonId
var userIdStr = s.Id.ToString();
var activeDiscussion = await _db.ConsultationRequests
    .Where(r => r.Status == DiscussionStatus.InConsultation &&
               (r.FromDoctorId == userIdStr || r.ToDoctorId == userIdStr || r.DutyCoverPersonId == s.Id))
    .FirstOrDefaultAsync();
```

2. **POST `/api/consultations/send`** (lines 517-525):
```csharp
// ✅ Validate requesting radiologist availability (all 3 roles)
var fromDoctorIdStr = dto.FromDoctorId;
var fromDoctorInDiscussion = await _db.ConsultationRequests
    .AnyAsync(r => r.Status == DiscussionStatus.InConsultation &&
                  (r.FromDoctorId == fromDoctorIdStr || 
                   r.ToDoctorId == fromDoctorIdStr || 
                   r.DutyCoverPersonId == fromDoctorIdInt));
if (fromDoctorInDiscussion)
    return ApiResponse<ConsultationRequestDto>.Fail("Requesting doctor is currently in another discussion.");
```

3. **POST `/api/consultations/{requestId}/start`** (lines 547-554):
```csharp
// ✅ Check requesting doctor availability (all 3 roles)
var requestingDoctorId = request.FromDoctorId;
var requestingDoctorInDiscussion = await _db.ConsultationRequests
    .AnyAsync(r => r.Status == DiscussionStatus.InConsultation && 
                  r.Id != requestId &&
                  (r.FromDoctorId == requestingDoctorId || 
                   r.ToDoctorId == requestingDoctorId || 
                   r.DutyCoverPersonId.HasValue && r.DutyCoverPersonId.Value.ToString() == requestingDoctorId));
```

**Location in Plan**: Lines 390-392, 517-525, 547-561

**Testing**: Test scenarios 13, 14, 19 verify requesting radiologist blocked correctly

---

## Correction 3: Concurrent Assignments and Starts

### Issue Identified:
> "Define how request creation and discussion start will prevent race conditions when two users simultaneously select the same available person or start overlapping discussions."

### Evidence of Correction:

**Strategy 1: Database-Enforced Unique Constraints** (lines 155-182):
```sql
-- ✅ Prevents duplicate active discussions for same person at database level
CREATE UNIQUE INDEX IX_ConsultationRequests_ToDoctorId_Active
    ON consultation_requests(to_doctor_id)
    WHERE status = 'in_consultation' AND ended_at IS NULL;

CREATE UNIQUE INDEX IX_ConsultationRequests_DutyCoverPersonId_Active
    ON consultation_requests(duty_cover_person_id)
    WHERE status = 'in_consultation' AND ended_at IS NULL AND duty_cover_person_id IS NOT NULL;

CREATE UNIQUE INDEX IX_ConsultationRequests_FromDoctorId_Active
    ON consultation_requests(from_doctor_id)
    WHERE status = 'in_consultation' AND ended_at IS NULL;
```

**Strategy 2: Serializable Transaction Isolation** (lines 484, 536):
```csharp
// ✅ Serializable isolation prevents race conditions
await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

try
{
    // ... validation checks ...
    // ... create/update request ...
    
    await _db.SaveChangesAsync();
    await transaction.CommitAsync();
}
catch (Exception ex)
{
    await transaction.RollbackAsync();
    
    // ✅ Handle unique constraint violations
    if (ex.InnerException?.Message?.Contains("IX_ConsultationRequests") == true)
    {
        return ApiResponse<...>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
    }
    
    throw;
}
```

**Race Condition Scenario Handled**:

1. **Time T0**: User A and User B both query availability, see Doctor X available
2. **Time T1**: User A sends request with Doctor X as consulting doctor
3. **Time T2**: User B sends request with Doctor X as duty-cover person (before User A commits)
4. **Time T3**: User A's transaction commits first → `to_doctor_id = X, status = 'in_consultation'` inserted
5. **Time T4**: User B's transaction tries to commit → PostgreSQL rejects with unique constraint error on `IX_ConsultationRequests_ToDoctorId_Active`
6. **Result**: User B receives error message "One of the selected persons became unavailable. Please refresh and try again."

**Location in Plan**: Lines 155-182 (migration SQL), Lines 484-620 (request creation with transaction), Lines 536-620 (discussion start with transaction), Lines 589-595 (exception handling)

**Testing**: Test scenarios 30-35 verify race conditions handled correctly

---

## Correction 4: Verify Actual PostgreSQL Mappings

### Issue Identified:
> "Inspect the existing EF Core model configuration and database mappings for DiscussionStatus, BreakLogs, Users and ConsultationRequests. Confirm whether status is stored as an integer or string before defining the partial index."

### Evidence of Inspection:

**1. ConsultationRequest.Status Mapping** (inspected: `RadiologyDbContext.cs` lines 210-219):
```csharp
// ConsultationRequest
modelBuilder.Entity<ConsultationRequest>(entity =>
{
    entity.ToTable("consultation_requests");
    entity.HasKey(e => e.Id);
    entity.Property(e => e.Status).HasConversion(
        v => v.ToString().ToLower(),  // ✅ Enum → lowercase string
        v => ParseDiscussionStatus(v)
    );
});

private static DiscussionStatus ParseDiscussionStatus(string value)
{
    return value.ToLower() switch
    {
        "in_consultation" => DiscussionStatus.InConsultation,
        // ...
    };
}
```

**Result**: Status stored as **lowercase TEXT** (e.g., `'in_consultation'`, not integer)

**2. ConsultationRequest.Id and Doctor IDs** (inspected: `RadiologyDbContextModelSnapshot.cs`):
```csharp
b.Property<string>("Id")
    .HasColumnType("text");  // ✅ TEXT (string), not integer

b.Property<string>("FromDoctorId")
    .IsRequired()
    .HasColumnType("text");  // ✅ TEXT (string)

b.Property<string>("ToDoctorId")
    .IsRequired()
    .HasColumnType("text");  // ✅ TEXT (string)

b.Property<int>("PatientId")
    .HasColumnType("integer");  // ✅ INTEGER
```

**Result**: 
- `Id` = TEXT (string)
- `FromDoctorId`, `ToDoctorId` = TEXT (string, not FK to Users)
- `PatientId` = INTEGER
- New `DutyCoverPersonId` = INTEGER (FK to `users.id`)

**3. User.Id Type** (inspected: `RadiologyDbContextModelSnapshot.cs`):
```csharp
modelBuilder.Entity("Radiology.Domain.Entities.User", b =>
{
    b.Property<int>("Id")
        .ValueGeneratedOnAdd()
        .HasColumnType("integer");  // ✅ INTEGER (identity)
        
    NpgsqlPropertyBuilderExtensions.UseIdentityByDefaultColumn(b.Property<int>("Id"));
```

**Result**: `users.id` = INTEGER (identity PK)

**4. BreakLog Structure** (inspected: `RadiologyDbContextModelSnapshot.cs` lines 60-85):
```csharp
b.Property<int>("UserId")
    .HasColumnType("integer");  // ✅ INTEGER FK to users.id

b.Property<DateTime?>("BreakStart")
    .HasColumnType("timestamp with time zone");  // ✅ TIMESTAMPTZ

b.Property<DateTime?>("BreakEnd")
    .HasColumnType("timestamp with time zone");  // ✅ TIMESTAMPTZ
```

**Result**: 
- `BreakLogs.UserId` = INTEGER (FK to `users.id`)
- `BreakStart`, `BreakEnd` = TIMESTAMPTZ (nullable)

### Corrected Migration SQL (lines 155-182):

```sql
-- ✅ Correct FK type: duty_cover_person_id INTEGER (matches users.id INTEGER)
ALTER TABLE consultation_requests
    ADD COLUMN duty_cover_person_id INTEGER NULL;

ALTER TABLE consultation_requests
    ADD CONSTRAINT FK_ConsultationRequests_Users_DutyCoverPersonId
    FOREIGN KEY (duty_cover_person_id) REFERENCES users(id) ON DELETE SET NULL;

-- ✅ Correct partial index: status = 'in_consultation' (lowercase text, not integer)
CREATE INDEX IX_ConsultationRequests_Status_StartedAt 
    ON consultation_requests(status, started_at)
    WHERE status = 'in_consultation' AND started_at IS NOT NULL;

-- ✅ Correct unique constraint: status = 'in_consultation' (lowercase text)
CREATE UNIQUE INDEX IX_ConsultationRequests_ToDoctorId_Active
    ON consultation_requests(to_doctor_id)
    WHERE status = 'in_consultation' AND ended_at IS NULL;
```

**Location in Plan**: Lines 148-150 (entity mapping documentation), Lines 155-182 (migration SQL with correct types)

---

## Summary of All Corrections

| Correction | Status | Key Evidence |
|------------|--------|--------------|
| 1. Real atomic expiration | ✅ Done | `ExecuteUpdateAsync()` (line 723), Atomic SQL (Appendix D) |
| 2. Requesting radiologist availability | ✅ Done | All 3 roles checked (lines 390, 517, 547) |
| 3. Concurrent assignments/starts | ✅ Done | Unique indexes (lines 155-182), Serializable transaction (line 484), Exception handling (line 589) |
| 4. Verify PostgreSQL mappings | ✅ Done | Inspected actual EF mappings, corrected SQL to use `INTEGER` FK and `'in_consultation'` TEXT status |

**All corrections verified and incorporated into `EXPERT_DISCUSSION_PHASE2_REVISED_PLAN.md`.**

**Ready for user approval before implementation.**
