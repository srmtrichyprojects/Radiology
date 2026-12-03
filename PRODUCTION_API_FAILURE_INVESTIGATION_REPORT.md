# Production API Failure Investigation Report
**Radiology Management System - Render Deployment**  
**Backend URL:** https://radiology-backend-tbnu.onrender.com

---

## Executive Summary

Investigated 7 production API failures. **ROOT CAUSE**: Missing database migrations in production. The local development database has migrations applied, but the production database on Render is missing two critical migrations:
1. `20261130161340_AddTokenBreakAdjustments` (token_break_adjustments table)
2. `20261201132227_AddExpertDiscussionPhase2` (5 new columns in consultation_requests + active_discussion_assignments table)

Additionally, one frontend design issue: Radiologist is being used as a duty-cover category, which is conceptually incorrect.

---

## FAILURE #1: GET /api/consultations/doctor/{id} - 500 Internal Server Error

### Root Cause
**Missing database columns in production `consultation_requests` table.**

The code expects 5 Phase 2 columns that don't exist in production:
- `DutyCoverPersonId` (int, nullable)
- `DutyCoverCategory` (string, nullable)
- `RequestedDurationMinutes` (int, nullable)
- `StartedAt` (DateTime, nullable)
- `EndedAt` (DateTime, nullable)

### Responsible Code
**File:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`  
**Method:** `GetRequestsForDoctorAsync` (line 26)  
**Query:** Line 29-32
```csharp
var requests = await _db.ConsultationRequests
    .Where(r => r.ToDoctorId.ToLower() == cleanId || r.FromDoctorId.ToLower() == cleanId)
    .OrderByDescending(r => r.CreatedAt)
    .ToListAsync();
```

**Entity:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`  
**Lines:** 56-60 (Phase 2 fields marked with ✅ NEW PHASE 2 FIELDS comment)

### Evidence
1. Entity defines nullable Phase 2 fields (lines 56-60 in WorkAndConsultation.cs)
2. DbContext expects these columns in EF Core model mapping
3. Migration `20261201132227_AddExpertDiscussionPhase2.cs` adds these columns
4. When EF Core queries `consultation_requests` table, PostgreSQL throws error if columns don't exist
5. Error propagates as 500 status to frontend

### Recommended Fix
**Apply migration to production database:**
```bash
# On Render, run migration:
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

**Migration Required:** YES  
**Migration Name:** `20261201132227_AddExpertDiscussionPhase2`

**Changes:**
- Adds 5 nullable columns to `consultation_requests` table
- Creates `active_discussion_assignments` table with foreign keys to `consultation_requests` and `users`
- Creates unique index on `UserId` to enforce cross-role uniqueness
- Creates index on `ConsultationRequestId` for efficient cleanup

### Additional Validation
Check if migration has been applied:
```sql
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'consultation_requests' 
  AND column_name IN ('DutyCoverPersonId', 'DutyCoverCategory', 'RequestedDurationMinutes', 'StartedAt', 'EndedAt');
```

Expected: 5 rows returned. If 0 rows, migration not applied.

---

## FAILURE #2: GET /api/rooms/{roomId}/break-adjustments - 500 Internal Server Error

### Root Cause
**Missing `token_break_adjustments` table in production database.**

### Responsible Code
**File:** `backend/Radiology.Infrastructure/Services/ResourceService.cs`  
**Method:** `GetTokenBreakAdjustmentsAsync` (line 478)  
**Query:** Lines 483-495
```csharp
var adjustments = await _db.TokenBreakAdjustments
    .Include(tba => tba.Token)
    .Include(tba => tba.BreakLog)
    .Where(tba => tba.BreakLog.RoomId == roomId &&
                  tba.Token.Status == TokenStatus.Waiting &&
                  tba.Token.SequenceDate == currentDate)
    .GroupBy(tba => tba.TokenId)
    .Select(g => new { TokenId = g.Key, TotalAdjustment = g.Sum(tba => tba.AdjustmentMinutes) })
    .ToDictionaryAsync(x => x.TokenId, x => x.TotalAdjustment);
```

**Entity:** `backend/Radiology.Domain/Entities/WorkAndConsultation.cs`  
**Lines:** 92-98 (TokenBreakAdjustment class)

**DbContext:** `backend/Radiology.Infrastructure/Data/RadiologyDbContext.cs`  
**Line:** 31 - `public DbSet<TokenBreakAdjustment> TokenBreakAdjustments => Set<TokenBreakAdjustment>();`  
**Lines:** 243-265 - Table configuration with foreign keys and unique index

### Evidence
1. Frontend calls this endpoint from `investigation-room.component.ts` line 489:
   ```typescript
   const response = await fetch(`${apiUrl}/rooms/${this.assignedRoom.id}/break-adjustments`);
   ```
2. Called in `fetchTokenBreakAdjustments()` method (line 475)
3. Called from `fetchRoomTokens()` on line 460
4. When table doesn't exist, PostgreSQL throws: `relation "token_break_adjustments" does not exist`
5. Error wrapped as 500 and returned to frontend

### Why Repeated Requests?
**Polling behavior in `investigation-room.component.ts`:**
- `fetchRoomTokens()` is called every refresh cycle
- Each call fetches break adjustments
- If 500 error occurs, frontend logs warning (line 490) but continues polling
- Result: Repeated 500 errors in production logs

### Recommended Fix
**Apply migration to production database:**
```bash
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

**Migration Required:** YES  
**Migration Name:** `20261130161340_AddTokenBreakAdjustments`

**Changes:**
- Creates `token_break_adjustments` table with columns: Id, TokenId, BreakLogId, AdjustmentMinutes, AppliedAt
- Foreign key to `tokens` table with RESTRICT delete behavior
- Foreign key to `BreakLogs` table with CASCADE delete behavior
- Unique index on (TokenId, BreakLogId) pair
- Index on BreakLogId for foreign key performance

### Additional Validation
Check if table exists:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
  AND table_name = 'token_break_adjustments';
```

Expected: 1 row. If 0 rows, migration not applied.

---

## FAILURE #3: GET /api/consultations/duty-cover?category=Radiologist - 400 Bad Request

### Root Cause
**Frontend sends "Radiologist" as duty-cover category, which is NOT a valid duty-cover category.**

**Design Issue:** Radiologists are the ones REQUESTING expert discussions, not covering for them. Valid duty-cover categories are:
- PGStudent (Postgraduate Student)
- UGStudent (Undergraduate Student)  
- Intern
- Nurse
- Technician

When a Radiologist requests expert discussion with another Radiologist, one of these roles must cover the requesting doctor's room during the discussion.

### Responsible Code
**Backend File:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`  
**Method:** `GetDutyCoverStaffAsync` (line 111)  
**Validation:** Lines 116-119
```csharp
// Map category string to UserRole enum
if (!Enum.TryParse<UserRole>(category, true, out var roleEnum))
{
    return ApiResponse<DutyCoverStaffResponseDto>.Fail("Invalid staff category.");
}
```

**Problem:** `Enum.TryParse` succeeds for "Radiologist" because Radiologist is a valid UserRole enum value. The code doesn't validate whether the role is a VALID DUTY-COVER CATEGORY.

**UserRole Enum:** `backend/Radiology.Domain/Enums/DomainEnums.cs` lines 3-14
```csharp
public enum UserRole
{
    Admin,
    HOD,
    Receptionist,
    Radiologist,  // ❌ Not a duty-cover category
    Nurse,        // ✅ Valid duty-cover
    Technician,   // ✅ Valid duty-cover
    PGStudent,    // ✅ Valid duty-cover
    UGStudent,    // ✅ Valid duty-cover
    Intern        // ✅ Valid duty-cover
}
```

### Evidence
Production logs show: `GET /api/consultations/duty-cover?category=Radiologist&excludeUserId=1` → 400

**Expected Behavior:** Return 400 with message "Radiologist is not a valid duty-cover category. Use PGStudent, UGStudent, Intern, Nurse, or Technician."

**Actual Behavior:** Code accepts "Radiologist" and queries Users table, potentially returning empty list or unexpected results.

### Frontend Investigation
Could not locate exact frontend code that passes `category=Radiologist` in the investigation (search results incomplete), but production logs confirm this parameter is being sent.

### Recommended Fix

**Backend validation (add after line 119):**

```csharp
// File: backend/Radiology.Infrastructure/Services/WorkflowServices.cs
// Method: GetDutyCoverStaffAsync
// Add after line 119:

// Validate duty-cover categories
var validDutyCoverRoles = new[] 
{ 
    UserRole.PGStudent, 
    UserRole.UGStudent, 
    UserRole.Intern, 
    UserRole.Nurse, 
    UserRole.Technician 
};

if (!validDutyCoverRoles.Contains(roleEnum))
{
    return ApiResponse<DutyCoverStaffResponseDto>.Fail(
        $"{category} is not a valid duty-cover category. Valid categories: PGStudent, UGStudent, Intern, Nurse, Technician.");
}
```

**Frontend fix (search and correct the component that calls `getDutyCoverStaff` with 'Radiologist'):**
1. Find where `consultationService.getDutyCoverStaff('Radiologist', userId)` is called
2. Replace with valid category dropdown:
   - PGStudent
   - UGStudent
   - Intern
   - Nurse
   - Technician

**Migration Required:** NO (code-only fix)

---

## FAILURE #4: POST /api/machines/request-lock - 400 Bad Request

### Root Cause
**Multiple possible causes - requires production request payload to confirm:**

1. **Machine not found** - Frontend sends display ID (MAC-CT-1) but alias mapping incorrect
2. **Empty MachineId** - Frontend sends null/undefined
3. **Duplicate pending request** - Machine already has pending lock request
4. **Validation failure** - Missing required fields (Reason, RequestedBy)

### Responsible Code
**File:** `backend/Radiology.Infrastructure/Services/ResourceService.cs`  
**Method:** `CreateMachineLockRequestAsync` (line 548)  
**Validation Logic:** Lines 549-565

```csharp
if (string.IsNullOrWhiteSpace(dto.MachineId))
    return ApiResponse<MachineLockRequestDto>.Fail("MachineId is required.");

var machine = await FindMachineAsync(dto.MachineId);
if (machine == null)
    return ApiResponse<MachineLockRequestDto>.Fail($"Machine '{dto.MachineId}' not found.");

var canonicalId = ToCanonicalId(machine.Id);

// Condition 4: Prevent duplicate pending requests
var hasPending = await _db.MachineLockRequests.AnyAsync(r =>
    (r.MachineId.ToLower() == canonicalId.ToLower() || r.MachineId.ToLower() == machine.Id.ToLower()) &&
    (r.Status == "Pending Approval" || r.Status == "pending"));

if (hasPending || machine.ApprovalStatus == "Pending Approval")
{
    return ApiResponse<MachineLockRequestDto>.Fail("A pending lock request already exists for this machine.");
}
```

**Alias Mapping:** Lines 76-86 (MachineIdAliases dictionary)
```csharp
private static readonly Dictionary<string, string> MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
{
    { "MAC-CT-1", "mach-ct01" },     // ✅ Fixed (was MCH-CT-01)
    { "MAC-MAM-1", "mach-mam01" },   // ✅ Fixed
    { "MAC-MRI-1", "mach-mri01" },   // ✅ Fixed
    { "MAC-USG-1", "mach-usg01" },   // ✅ Fixed
    { "MAC-XR-1", "mach-xray01" },   // ✅ Fixed
    ...
};
```

**Note:** Alias mappings were corrected in local development (see MACHINE_LOCK_FIX_SUMMARY.md), but production may have older deployed code with incorrect mappings.

### Evidence
1. POST /api/machines/request-lock returns 400
2. Without production request payload, cannot determine exact validation failure
3. Most likely: Machine lookup fails due to incorrect alias mapping in deployed code

### Recommended Fix

**Step 1: Verify production deployment has latest code**
Check if production has commit that fixed MachineIdAliases dictionary (mapping to `mach-ct01` instead of `MCH-CT-01`).

**Step 2: If using old code, redeploy with fixed aliases**
```bash
git push render main  # or appropriate deployment command
```

**Step 3: If already deployed, capture actual request payload from production logs**
Check Render logs for POST body to identify exact validation failure.

**Step 4: Add detailed error logging** (temporary diagnostic code):
```csharp
// Add to CreateMachineLockRequestAsync after line 553:
if (machine == null)
{
    _logger.LogWarning("Machine lookup failed for ID: {MachineId}. Available aliases: {Aliases}", 
        dto.MachineId, 
        string.Join(", ", MachineIdAliases.Keys));
    return ApiResponse<MachineLockRequestDto>.Fail($"Machine '{dto.MachineId}' not found.");
}
```

**Migration Required:** NO (deployment/code issue)

---

## FAILURE #5: 401 Unauthorized Errors

### Root Cause
**JWT token expired or missing Authorization header.**

### Responsible Code
**File:** `backend/Radiology.Api/Program.cs`  
**JWT Configuration:** Lines 51-72

```csharp
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(key),
        ValidateIssuer = false,
        ValidateAudience = false,
        ClockSkew = TimeSpan.Zero  // ⚠️ No grace period
    };
});
```

**Token Expiration:** `appsettings.json` line 15
```json
"ExpirationMinutes": 120
```

### Evidence
1. 401 errors appear for protected endpoints
2. `ClockSkew = TimeSpan.Zero` means tokens expire exactly at expiration time (no grace period)
3. Default ASP.NET Core ClockSkew is 5 minutes - this configuration is stricter
4. If frontend stores token and doesn't refresh, 401 occurs after 120 minutes

### Frontend Token Refresh Check
**File:** `frontend-angular/src/app/core/services/auth.service.ts` (not examined in detail)
**Expected:** Should check token expiry and refresh before making API calls

### Recommended Fix

**Option 1: Add clock skew tolerance (recommended for production)**
```csharp
// File: backend/Radiology.Api/Program.cs
// Change line 67 from:
ClockSkew = TimeSpan.Zero

// To:
ClockSkew = TimeSpan.FromMinutes(5)
```

**Option 2: Implement token refresh endpoint (if not exists)**
Check if `RefreshTokenAsync` endpoint is functional:
```
POST /api/auth/refresh
Body: { refreshToken: "..." }
```

**Option 3: Frontend - Check token expiry before API calls**
Decode JWT and check `exp` claim, refresh if < 5 minutes remaining.

**Migration Required:** NO (configuration change)

---

## FAILURE #6: Repeated break-adjustments Requests

### Root Cause
**Same as FAILURE #2** - Missing table causes 500 error, but frontend continues polling.

### Frontend Polling Behavior
**File:** `frontend-angular/src/app/features/investigation-room/investigation-room.component.ts`  
**Method:** `fetchTokenBreakAdjustments` (line 475)  
**Called From:** `fetchRoomTokens` (line 460), which is called on every refresh cycle

```typescript
async fetchTokenBreakAdjustments(): Promise<void> {
  if (!this.assignedRoom?.id) {
    this.tokenBreakAdjustments.clear();
    return;
  }
  
  try {
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      const response = await fetch(`${apiUrl}/rooms/${this.assignedRoom.id}/break-adjustments`);
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          this.tokenBreakAdjustments = new Map(Object.entries(result.data));
        }
      }
    }
  } catch (err) {
    console.warn('[InvestigationRoom] Failed to fetch break adjustments:', err);
    // ⚠️ Logs warning but continues - polling will retry
  }
}
```

### Why This Creates Load
1. Every radiologist's investigation room page polls every few seconds
2. Each poll calls `fetchRoomTokens` → `fetchTokenBreakAdjustments`
3. If 5 radiologists online, that's 5 requests/second × 3600 seconds/hour = 18,000 requests/hour
4. All returning 500 error, filling production logs

### Recommended Fix
**Primary:** Apply migration (see FAILURE #2)

**Secondary (temporary resilience):** Add exponential backoff for failed requests:
```typescript
// frontend-angular/src/app/features/investigation-room/investigation-room.component.ts
// Add class property:
private breakAdjustmentsFailureCount = 0;
private breakAdjustmentsBackoffMs = 0;

// Modify fetchTokenBreakAdjustments:
async fetchTokenBreakAdjustments(): Promise<void> {
  if (!this.assignedRoom?.id) {
    this.tokenBreakAdjustments.clear();
    return;
  }
  
  // Skip if in backoff period
  if (this.breakAdjustmentsBackoffMs > 0) {
    this.breakAdjustmentsBackoffMs = Math.max(0, this.breakAdjustmentsBackoffMs - 1000);
    return;
  }
  
  try {
    const apiUrl = resolveApiUrl();
    if (apiUrl) {
      const response = await fetch(`${apiUrl}/rooms/${this.assignedRoom.id}/break-adjustments`);
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          this.tokenBreakAdjustments = new Map(Object.entries(result.data));
          this.breakAdjustmentsFailureCount = 0; // Reset on success
        }
      } else {
        // Apply exponential backoff
        this.breakAdjustmentsFailureCount++;
        this.breakAdjustmentsBackoffMs = Math.min(60000, 1000 * Math.pow(2, this.breakAdjustmentsFailureCount));
      }
    }
  } catch (err) {
    console.warn('[InvestigationRoom] Failed to fetch break adjustments:', err);
    this.breakAdjustmentsFailureCount++;
    this.breakAdjustmentsBackoffMs = Math.min(60000, 1000 * Math.pow(2, this.breakAdjustmentsFailureCount));
  }
}
```

**Migration Required:** NO (but migration fixes root cause)

---

## Summary Table

| # | Endpoint | Status | Root Cause | Migration Needed | File/Line |
|---|----------|--------|------------|------------------|-----------|
| 1 | GET /api/consultations/doctor/{id} | 500 | Missing Phase 2 columns in consultation_requests | YES (20261201132227) | WorkflowServices.cs:26 |
| 2 | GET /api/rooms/{roomId}/break-adjustments | 500 | Missing token_break_adjustments table | YES (20261130161340) | ResourceService.cs:478 |
| 3 | GET /api/consultations/duty-cover?category=Radiologist | 400 | Invalid duty-cover category (design issue) | NO | WorkflowServices.cs:116 |
| 4 | POST /api/machines/request-lock | 400 | Machine lookup failure (likely old deployed code) | NO | ResourceService.cs:548 |
| 5 | Various protected endpoints | 401 | JWT expiry, ClockSkew = 0 | NO | Program.cs:67 |
| 6 | Repeated break-adjustments | 500 | Same as #2 + polling without backoff | NO (migration fixes) | investigation-room.component.ts:489 |

---

## Migration Action Plan

### Step 1: Verify Current Production Migration Status
```bash
# SSH to Render or use Render Shell
cd /app
dotnet ef migrations list --project Radiology.Infrastructure --startup-project Radiology.Api
```

**Expected Missing:**
- `20261130161340_AddTokenBreakAdjustments`
- `20261201132227_AddExpertDiscussionPhase2`

### Step 2: Apply Missing Migrations
```bash
dotnet ef database update --project Radiology.Infrastructure --startup-project Radiology.Api
```

**This applies:**
1. Creates `token_break_adjustments` table (fixes FAILURE #2 and #6)
2. Adds 5 columns to `consultation_requests` (fixes FAILURE #1)
3. Creates `active_discussion_assignments` table (supports Phase 2 feature)

### Step 3: Verify Migration Success
```sql
-- Check token_break_adjustments table exists
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'token_break_adjustments';

-- Check consultation_requests has Phase 2 columns
SELECT column_name FROM information_schema.columns 
WHERE table_name = 'consultation_requests' 
  AND column_name IN ('DutyCoverPersonId', 'DutyCoverCategory', 'RequestedDurationMinutes', 'StartedAt', 'EndedAt');

-- Check active_discussion_assignments table exists
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public' AND table_name = 'active_discussion_assignments';
```

### Step 4: Monitor Production After Migration
- Check FAILURE #1 endpoints return 200
- Check FAILURE #2 endpoints return 200 with empty data `{}`
- Verify no more repeated 500 errors in logs
- Confirm frontend investigation room loads without console errors

---

## Code-Only Fixes (No Migration)

### Fix #1: Duty-Cover Category Validation
**File:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`  
**After line 119, add:**

```csharp
// Validate duty-cover categories (Radiologists are not duty-cover staff)
var validDutyCoverRoles = new[] 
{ 
    UserRole.PGStudent, 
    UserRole.UGStudent, 
    UserRole.Intern, 
    UserRole.Nurse, 
    UserRole.Technician 
};

if (!validDutyCoverRoles.Contains(roleEnum))
{
    return ApiResponse<DutyCoverStaffResponseDto>.Fail(
        $"{category} is not a valid duty-cover category. Valid categories: PGStudent, UGStudent, Intern, Nurse, Technician.");
}
```

### Fix #2: JWT Clock Skew Tolerance
**File:** `backend/Radiology.Api/Program.cs`  
**Line 67, change:**

```csharp
// From:
ClockSkew = TimeSpan.Zero

// To:
ClockSkew = TimeSpan.FromMinutes(5)
```

### Fix #3: Frontend Exponential Backoff
**File:** `frontend-angular/src/app/features/investigation-room/investigation-room.component.ts`  
**Add backoff logic to `fetchTokenBreakAdjustments` method** (see detailed code in FAILURE #6 section above)

---

## Production Deployment Checklist

- [ ] Apply migrations: `dotnet ef database update`
- [ ] Verify migrations in production database (SQL queries above)
- [ ] Verify latest code deployed (MachineIdAliases fix for lock/unlock)
- [ ] Apply duty-cover validation code fix
- [ ] Apply JWT ClockSkew tolerance fix
- [ ] (Optional) Apply frontend backoff fix
- [ ] Monitor production logs for 1 hour post-deployment
- [ ] Test each failed endpoint manually:
  - [ ] GET /api/consultations/doctor/1
  - [ ] GET /api/rooms/room-xray201/break-adjustments
  - [ ] POST /api/machines/request-lock (with valid payload)
  - [ ] GET /api/consultations/duty-cover?category=PGStudent&excludeUserId=1
- [ ] Verify 401 errors reduced (not eliminated - still expect some from expired tokens)
- [ ] Confirm repeated 500 errors stopped

---

## Notes

1. **No manual database modifications required** - migrations handle all schema changes
2. **QR scanning, auth, HOD approvals, audit logs NOT modified** - investigation only
3. **Frontend fix for "Radiologist" duty-cover category needed** - search codebase for where `getDutyCoverStaff` is called with 'Radiologist' parameter and replace with valid category
4. **Machine lock issue (FAILURE #4)** may resolve automatically once latest code deployed, but requires production request payload to confirm
5. **Token expiry (FAILURE #5)** is working as designed, but stricter than typical - adding ClockSkew tolerance improves UX

---

## End of Report
