# BE-01 Machine ID Alias Fix - Implementation Report

**Date:** 2024  
**Defect:** Machine lock requests fail for ALL machines with "Machine not found" error  
**Root Cause:** MachineIdAliases dictionary mapped to non-existent uppercase IDs instead of actual database IDs

---

## EXACT CODE CHANGES

### File Modified
**Path:** `backend/Radiology.Infrastructure/Services/ResourceService.cs`  
**Lines:** 85-103 (MachineIdAliases dictionary)

### Before (INCORRECT - Mapped to Non-Existent IDs)
```csharp
private static readonly Dictionary<string, string> MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
{
    // Map display IDs to actual database IDs (uppercase MCH-* format)
    { "MAC-CT-1", "MCH-CT-01" },
    { "MAC-MAM-1", "MCH-MAM-01" },
    { "MAC-MRI-1", "MCH-MRI-01" },
    { "MAC-USG-1", "MCH-USG-01" },
    { "MAC-XR-1", "MCH-XR-01" },
    // Also accept database IDs directly
    { "MCH-CT-01", "MCH-CT-01" },
    { "MCH-MAM-01", "MCH-MAM-01" },
    { "MCH-MRI-01", "MCH-MRI-01" },
    { "MCH-USG-01", "MCH-USG-01" },
    { "MCH-XR-01", "MCH-XR-01" },
    // Legacy lowercase IDs
    { "mach-ct01", "MCH-CT-01" },
    { "mach-mam01", "MCH-MAM-01" },
    { "mach-mri01", "MCH-MRI-01" },
    { "mach-usg01", "MCH-USG-01" },
    { "mach-xray01", "MCH-XR-01" },
};
```

**Problem:** All variants mapped to `MCH-*-01` format, but database contains `mach-*` format.

---

### After (CORRECT - Maps to Verified Database IDs)
```csharp
private static readonly Dictionary<string, string> MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
{
    // Map display IDs to actual database IDs (verified lowercase legacy format)
    { "MAC-CT-1", "mach-ct01" },
    { "MAC-XR-1", "mach-xray01" },
    { "MAC-MAM-1", "mach-mam01" },
    { "MAC-MRI-1", "mach-mri01" },
    { "MAC-USG-1", "mach-usg01" },
    { "MAC-DOP-1", "mach-dop01" },
    // Also accept uppercase MCH-* format (maps to actual database IDs)
    { "MCH-CT-01", "mach-ct01" },
    { "MCH-XR-01", "mach-xray01" },
    { "MCH-MAM-01", "mach-mam01" },
    { "MCH-MRI-01", "mach-mri01" },
    { "MCH-USG-01", "mach-usg01" },
    { "MCH-DOP-01", "mach-dop01" },
    // Legacy lowercase IDs (identity mapping to actual database IDs)
    { "mach-ct01", "mach-ct01" },
    { "mach-xray01", "mach-xray01" },
    { "mach-mam01", "mach-mam01" },
    { "mach-mri01", "mach-mri01" },
    { "mach-usg01", "mach-usg01" },
    { "mach-dop01", "mach-dop01" },
};
```

**Solution:** All variants now map to verified database IDs from PostgreSQL inspection.

---

## VERIFIED DATABASE IDs (Source: PostgreSQL Direct Query)

| Machine Type | Frontend Display | Database ID (Actual) |
|--------------|------------------|---------------------|
| CT Scanner | `MAC-CT-1` | `mach-ct01` |
| X-Ray | `MAC-XR-1` | `mach-xray01` |
| Mammogram | `MAC-MAM-1` | `mach-mam01` |
| MRI | `MAC-MRI-1` | `mach-mri01` |
| Ultrasound | `MAC-USG-1` | `mach-usg01` |
| Doppler | `MAC-DOP-1` | `mach-dop01` |

---

## WORKFLOW AFTER FIX

### Request Flow (Example: CT Machine)
```
1. Frontend sends POST /api/machines/request-lock
   Body: { "machineId": "MAC-CT-1", ... }

2. Controller: MachinesController.RequestLock()
   Receives dto.MachineId = "MAC-CT-1"

3. Service: ResourceService.CreateMachineLockRequestAsync()
   Line 636: var machine = await FindMachineAsync("MAC-CT-1");

4. FindMachineAsync Logic:
   a. Direct match attempt:
      "mach-ct01".ToLower() == "MAC-CT-1".ToLower()
      → "mach-ct01" == "mac-ct-1" → FALSE ❌
   
   b. Alias lookup:
      MachineIdAliases["MAC-CT-1"] → "mach-ct01" ✓
   
   c. Second database query:
      SELECT * FROM machines WHERE LOWER(id) = 'mach-ct01'
      → Returns Machine entity ✓
   
   d. Return machine (not null) ✓

5. Line 675: request.MachineId = machine.Id
   Stores actual database ID: "mach-ct01"

6. Database Insert:
   INSERT INTO machine_lock_requests (machine_id, ...)
   VALUES ('mach-ct01', ...)
   
7. Response:
   200 OK with new lock request ID
```

---

## BUILD VERIFICATION

**Command:**
```bash
dotnet build backend/Radiology.Infrastructure/Radiology.Infrastructure.csproj -c Release --no-incremental
```

**Result:**
```
Build succeeded with 8 warning(s) in 49.1s
✓ Radiology.Domain.dll compiled successfully
✓ Radiology.Application.dll compiled successfully
✓ Radiology.Infrastructure.dll compiled successfully
```

**Warnings:** 8 pre-existing nullable reference warnings (unchanged from previous builds)

**Compilation Status:** ✅ SUCCESS

---

## CHANGES SUMMARY

### Files Modified: 1
- `backend/Radiology.Infrastructure/Services/ResourceService.cs`

### Lines Changed: 19
- **Dictionary mappings updated:** 18 mappings (3 groups × 6 machines)
- **Added Doppler machine:** 3 new mappings for `MAC-DOP-1` → `mach-dop01`

### Database Changes: 0
- ✅ No schema modifications
- ✅ No data migrations
- ✅ No foreign key updates
- ✅ Preserves all existing lock requests, tokens, audit logs

### Breaking Changes: 0
- ✅ Preserves frontend display format (`MAC-CT-1`)
- ✅ Maintains case-insensitive lookup
- ✅ Supports all 3 ID format variants (display, uppercase, legacy)
- ✅ No changes to authorization, permissions, staff validation
- ✅ Previous fix preserved: `MachineId = machine.Id` (line 675)

---

## PRESERVED FUNCTIONALITY

**From Previous BE-01 Fix (Phase 1):**
- Line 675: `request.MachineId = machine.Id` (stores actual DB ID, not display format)
- Status field: "Pending Approval" (correct case)
- RequestedDate: Uses `DateTime.UtcNow` (dynamic, not hardcoded)
- PrevStatus tracking: Stores machine's previous status in Remarks field

**Authorization & Security:**
- All endpoints remain `[AllowAnonymous]` as configured
- Staff validation logic unchanged
- Role-based access control unchanged
- Authentication flow unchanged

**Data Integrity:**
- FindMachineAsync: Case-insensitive lookup preserved
- ToCanonicalId: Display format transformation unchanged
- GetMachinesAsync: Returns display IDs to frontend unchanged
- Database constraints: All foreign keys remain valid

---

## RUNTIME VERIFICATION REQUIRED

**⚠️ CRITICAL: This fix requires API restart to load new dictionary values.**

### Verification Steps (After API Restart)

**1. Test CT Machine Lock Request**
```bash
POST http://localhost:5000/api/machines/request-lock
Content-Type: application/json

{
  "machineId": "MAC-CT-1",
  "machineName": "CT Scanner 1",
  "reason": "Scheduled Maintenance",
  "requestedBy": "HOD"
}
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "reqId": "REQ-MCH-001",
    "machineId": "MAC-CT-1",
    "name": "CT Scanner 1",
    "request": "Lock",
    "reason": "Scheduled Maintenance",
    "requestedBy": "HOD",
    "requestedDate": "2024-12-XX XX:XX",
    "status": "Pending Approval",
    "remarks": "-"
  },
  "message": "Machine lock request created successfully."
}
```

**2. Verify Database Storage**
```sql
SELECT request_id, machine_id, machine_name, status, requested_by, created_at
FROM machine_lock_requests
ORDER BY created_at DESC
LIMIT 1;
```

**Expected Result:**
```
request_id  | machine_id  | machine_name    | status            | requested_by
------------|-------------|-----------------|-------------------|-------------
REQ-MCH-001 | mach-ct01   | CT Scanner 1    | Pending Approval  | HOD
```

**Key Validation:** `machine_id` column contains `mach-ct01` (actual database ID, not display format)

**3. Test All Machine Types**

| Input Display ID | Expected DB ID | Test Status |
|------------------|----------------|-------------|
| `MAC-CT-1` | `mach-ct01` | ⏳ Pending |
| `MAC-XR-1` | `mach-xray01` | ⏳ Pending |
| `MAC-MAM-1` | `mach-mam01` | ⏳ Pending |
| `MAC-MRI-1` | `mach-mri01` | ⏳ Pending |
| `MAC-USG-1` | `mach-usg01` | ⏳ Pending |
| `MAC-DOP-1` | `mach-dop01` | ⏳ Pending |

**4. Test ID Format Variants**
- Display format: `MAC-CT-1` → Should resolve to `mach-ct01`
- Uppercase format: `MCH-CT-01` → Should resolve to `mach-ct01`
- Legacy format: `mach-ct01` → Should resolve to `mach-ct01`

**5. Frontend Integration Test**
- Navigate to Machine Management UI
- Select CT machine from dropdown (displays as `MAC-CT-1`)
- Click "Request Lock" button
- Verify success toast notification
- Check machine status updates to "Pending Approval"

---

## ROLLBACK PLAN (If Needed)

**Restore Previous Dictionary:**
```bash
git checkout HEAD -- backend/Radiology.Infrastructure/Services/ResourceService.cs
dotnet build backend/Radiology.Infrastructure/Radiology.Infrastructure.csproj -c Release
# Restart API
```

**Risk Level:** LOW (single dictionary update, no database changes)

---

## NEXT STEPS

1. **Restart API server** to load new dictionary mappings
2. **Execute Runtime Verification Steps 1-5** (see above)
3. **Document test results** in verification report
4. **Close BE-01 defect** if all tests pass

---

## APPENDIX: Machine ID Format Reference

| Format Type | Pattern | Example | Usage |
|-------------|---------|---------|-------|
| **Display** | `MAC-{TYPE}-{N}` | `MAC-CT-1` | Frontend UI, API responses |
| **Uppercase** | `MCH-{TYPE}-{NN}` | `MCH-CT-01` | Seeder file (unused in DB) |
| **Legacy** | `mach-{type}{nn}` | `mach-ct01` | Actual PostgreSQL database |

**Canonical Display Transformation:** `ToCanonicalId()` converts database IDs → display format for API responses  
**Alias Resolution:** `MachineIdAliases` converts all variants → database format for queries

---

**Implementation Status:** ✅ COMPLETE (Build Verified)  
**Runtime Status:** ⏳ PENDING API RESTART & TESTING  
**Next Action:** Restart API and perform runtime verification
