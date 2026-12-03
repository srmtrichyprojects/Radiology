# URGENT: Machine Lock/Unlock Fix - Backend Restart Required

## 🚨 Critical Issue Identified

**Problem:** Backend was running OLD code even after the fix was applied!

**Timeline:**
1. ✅ Fix applied to `ResourceService.cs` at ~11:20
2. ✅ Code compiled successfully  
3. ❌ Backend was still running since 11:12 (OLD code)
4. ❌ Users still saw "Machine not found" errors
5. ✅ Backend restarted at 11:23 with NEW code

---

## Root Cause

### Primary Issue
**Machine ID mismatch:** Frontend sends `MAC-CT-1`, database has `MCH-CT-01`

### Secondary Issue  
**Backend not restarted:** Old code continued running after fix was deployed

---

## Fix Applied

### File Modified
`backend/Radiology.Infrastructure/Services/ResourceService.cs`

### Changes Made
Corrected `MachineIdAliases` dictionary (Lines 72-85):

**Before (Incorrect):**
```csharp
{ "MAC-CT-1", "mach-ct01" }     // ❌ Wrong - doesn't exist
{ "MAC-MAM-1", "mach-mam01" }   // ❌ Wrong
{ "MAC-MRI-1", "mach-mri01" }   // ❌ Wrong
{ "MAC-USG-1", "mach-usg01" }   // ❌ Wrong
{ "MAC-XR-1", "mach-xray01" }   // ❌ Wrong
```

**After (Correct):**
```csharp
{ "MAC-CT-1", "MCH-CT-01" }     // ✅ Matches database
{ "MAC-MAM-1", "MCH-MAM-01" }   // ✅ Matches database
{ "MAC-MRI-1", "MCH-MRI-01" }   // ✅ Matches database
{ "MAC-USG-1", "MCH-USG-01" }   // ✅ Matches database
{ "MAC-XR-1", "MCH-XR-01" }     // ✅ Matches database
```

---

## Backend Status

### Current Status
✅ **Backend running with FIXED code**
- Process ID: 31528
- Started: 11:23 AM (December 3, 2026)
- Running on: https://localhost:7001
- Code version: Latest (with correct alias mappings)

### Previous Status (Before Restart)
❌ **Backend was running OLD code**
- Process ID: 11640  
- Started: 11:12 AM (before fix)
- Had incorrect alias mappings
- Caused "Machine not found" errors

---

## Testing Instructions

### Prerequisites
✅ Backend is running (started at 11:23)  
✅ Frontend is accessible at http://172.31.99.204:4200  
✅ You have Admin credentials

### Test Procedure

#### 1. Login
- Navigate to: http://172.31.99.204:4200
- Username: `Admin`
- Password: `123456`

#### 2. Navigate to Resources
- Click: **Admin Dashboard** in sidebar
- Click: **Resources** tab

#### 3. Test Each Machine

**CT Scan (MAC-CT-1):**
1. Click **"Lock"** button
2. **Expected:** 
   - ✅ Success (no "Machine not found" error)
   - ✅ Status changes to "Locked"
   - ✅ Button changes to "Unlock"
3. Click **"Unlock"** button  
4. **Expected:**
   - ✅ Success
   - ✅ Status returns to "Operational"
   - ✅ Button changes to "Lock"

**X-Ray (MAC-XR-1):**
1. Click **"Lock"**
2. **Expected:** ✅ Success, status → "Locked", button → "Unlock"
3. Click **"Unlock"**
4. **Expected:** ✅ Success, status → "Operational", button → "Lock"

**Mammography (MAC-MAM-1):**
1. Click **"Lock"**
2. **Expected:** ✅ Success, status → "Locked", button → "Unlock"
3. Click **"Unlock"**
4. **Expected:** ✅ Success, status → "Operational", button → "Lock"

**MRI (MAC-MRI-1):**
1. Click **"Lock"**
2. **Expected:** ✅ Success, status → "Locked", button → "Unlock"
3. Click **"Unlock"**
4. **Expected:** ✅ Success, status → "Operational", button → "Lock"

**Ultrasound (MAC-USG-1):**
1. Click **"Lock"**
2. **Expected:** ✅ Success, status → "Locked", button → "Unlock"
3. Click **"Unlock"**
4. **Expected:** ✅ Success, status → "Operational", button → "Lock"

---

## Expected API Behavior

### Request Details

**URL:**
```
POST https://localhost:7001/api/machines/set-lock?machineId=MAC-CT-1
```

**Headers:**
```
Content-Type: application/json
Authorization: Bearer <JWT_TOKEN>
```

**Request Body (Lock):**
```json
{
  "locked": true,
  "reason": "Locked by Admin",
  "requestedBy": "Admin"
}
```

**Request Body (Unlock):**
```json
{
  "locked": false,
  "reason": "",
  "requestedBy": "Admin"
}
```

### Expected Response (Success)

**Status:** 200 OK

**Body:**
```json
{
  "success": true,
  "message": "Machine lock status updated to locked.",
  "data": true
}
```

### Previous Response (Before Fix)

**Status:** 200 OK (but with failure)

**Body:**
```json
{
  "success": false,
  "message": "Machine 'MAC-CT-1' not found.",
  "data": false
}
```

---

## Backend Lookup Flow

### After Fix (Correct)

1. **Frontend sends:** `machineId=MAC-CT-1`
2. **Controller receives:** `"MAC-CT-1"`
3. **Service calls:** `FindMachineAsync("MAC-CT-1")`
4. **Direct match attempt:** Query `WHERE Id = 'MAC-CT-1'` → Not found
5. **Alias lookup:** `MachineIdAliases["MAC-CT-1"]` → Returns `"MCH-CT-01"` ✅
6. **Aliased query:** Query `WHERE Id = 'MCH-CT-01'` → Found! ✅
7. **Update machine:** Set status to "locked" or "active"
8. **Return:** Success response

### Before Fix (Incorrect)

1. **Frontend sends:** `machineId=MAC-CT-1`
2. **Controller receives:** `"MAC-CT-1"`
3. **Service calls:** `FindMachineAsync("MAC-CT-1")`
4. **Direct match attempt:** Query `WHERE Id = 'MAC-CT-1'` → Not found
5. **Alias lookup:** `MachineIdAliases["MAC-CT-1"]` → Returns `"mach-ct01"` ❌
6. **Aliased query:** Query `WHERE Id = 'mach-ct01'` → Not found ❌
7. **Return:** Error "Machine 'MAC-CT-1' not found"

---

## Database Schema Reference

### Machines Table Structure

**Table Name:** `machines`

**Key Columns:**
- `"Id"` (Primary Key, VARCHAR) - e.g., `MCH-CT-01`, `MCH-XR-01`
- `"Name"` (VARCHAR) - e.g., `Siemens SOMATOM Force 128-Slice CT`
- `"Modality"` (VARCHAR) - e.g., `ct`, `xray`, `ultrasound`
- `"Status"` (VARCHAR) - e.g., `active`, `locked`, `maintenance`
- `"Room"` (VARCHAR) - e.g., `CT301`, `room-ct301`
- `"Doctor"` (VARCHAR) - Assigned doctor name
- `"LockReason"` (VARCHAR, nullable) - Reason for lock

### Actual Machine IDs in Database

Based on `DatabaseSeeder.cs` (Lines 82-86):

```
MCH-USG-01  → GE Voluson E10 Ultrasound
MCH-XR-01   → Siemens Digital X-Ray
MCH-CT-01   → Siemens SOMATOM Force 128-Slice CT
MCH-MRI-01  → Siemens MAGNETOM Vida 3T MRI
MCH-MAM-01  → Hologic Mammography
```

### Frontend Display IDs

What users see in the UI:

```
MAC-USG-1   → Ultrasound
MAC-XR-1    → X-Ray
MAC-CT-1    → CT Scan
MAC-MRI-1   → MRI
MAC-MAM-1   → Mammography
```

---

## Verification Checklist

### Pre-Test Verification
- [x] Backend restarted with new code (11:23 AM)
- [x] Backend process running (PID 31528)
- [x] Backend accessible at https://localhost:7001
- [x] Frontend accessible at http://172.31.99.204:4200
- [x] Admin credentials available

### Lock/Unlock Test Results

**CT Scan (MAC-CT-1):**
- [ ] Lock succeeds (no error)
- [ ] Status changes to "Locked"
- [ ] Button changes to "Unlock"
- [ ] Unlock succeeds
- [ ] Status returns to "Operational"
- [ ] Button changes to "Lock"

**X-Ray (MAC-XR-1):**
- [ ] Lock succeeds
- [ ] Status changes to "Locked"
- [ ] Unlock succeeds
- [ ] Status returns to "Operational"

**Mammography (MAC-MAM-1):**
- [ ] Lock succeeds
- [ ] Status changes to "Locked"
- [ ] Unlock succeeds
- [ ] Status returns to "Operational"

**MRI (MAC-MRI-1):**
- [ ] Lock succeeds
- [ ] Status changes to "Locked"
- [ ] Unlock succeeds
- [ ] Status returns to "Operational"

**Ultrasound (MAC-USG-1):**
- [ ] Lock succeeds
- [ ] Status changes to "Locked"
- [ ] Unlock succeeds
- [ ] Status returns to "Operational"

### Browser Console Verification
- [ ] No JavaScript errors
- [ ] Network tab shows 200 OK responses
- [ ] Response body shows `"success": true`
- [ ] No "Machine not found" errors

---

## Troubleshooting

### If Lock Still Fails

**1. Verify Backend Version**
```powershell
Get-Process Radiology.Api | Select-Object StartTime
```
- **Expected:** Start time should be 11:23 or later
- **If earlier:** Backend needs restart

**2. Check Backend Logs**
Look for console output showing:
```
info: Microsoft.EntityFrameworkCore.Database.Command[20101]
      Executed DbCommand (Xms) [Parameters=[], CommandType='Text', CommandTimeout='30']
      SELECT ... FROM machines WHERE ...
```

**3. Verify Alias Mapping**
Check `ResourceService.cs` line 78:
```csharp
{ "MAC-CT-1", "MCH-CT-01" }  // Should map to MCH-CT-01
```

**4. Check Frontend Request**
Open browser DevTools → Network tab:
- Request URL should be: `/api/machines/set-lock?machineId=MAC-CT-1`
- Request method should be: `POST`
- Request body should contain: `{ "locked": true, ... }`

**5. Manual Database Query**
If you have database access:
```sql
SELECT "Id", "Name", "Status" FROM machines WHERE "Id" = 'MCH-CT-01';
```
Should return: 1 row with CT machine

---

## What Was Preserved

✅ **HOD Lock Request Workflow**
- HOD can still request locks
- Requests go through approval process
- Admin can approve/reject

✅ **Admin Approval Process**
- Admin cannot bypass pending approvals
- Approval creates audit trail
- Lock status updates after approval

✅ **Authentication & Authorization**
- JWT token required
- Only authenticated Admin can lock directly
- Role-based permissions intact

✅ **Audit Logging**
- MachineLockRequest records created
- RequestedBy, Reason tracked
- Timestamps preserved

✅ **Other Functionality**
- QR scanning unchanged
- Patient booking unchanged
- Queue management unchanged
- Token flow unchanged

---

## Summary

### Root Cause
1. **Code Issue:** Machine ID alias mapping pointed to wrong IDs
2. **Deployment Issue:** Backend not restarted after fix

### Fix Applied
1. ✅ Corrected all 5 machine aliases in `ResourceService.cs`
2. ✅ Restarted backend at 11:23 with new code

### Current Status
- **Backend:** ✅ Running with fixed code (PID 31528)
- **Frontend:** ✅ Unchanged (no modifications needed)
- **Database:** ✅ Unchanged (no migrations)
- **Testing:** ⏳ Awaiting manual verification

### Next Step
**MANUAL TESTING REQUIRED:**
1. Login as Admin
2. Navigate to Resources
3. Test Lock/Unlock for all 5 machines
4. Verify no "Machine not found" errors
5. Confirm status updates correctly

---

## Files Changed

**Modified: 1 file**
- `backend/Radiology.Infrastructure/Services/ResourceService.cs`
  - Lines 72-85: `MachineIdAliases` dictionary
  - Lines 62-71: `CanonicalDisplayIds` dictionary

**Created: 2 documentation files**
- `MACHINE_LOCK_FIX.md` - Detailed technical documentation
- `MACHINE_LOCK_FIX_SUMMARY.md` - Quick reference guide
- `MACHINE_LOCK_URGENT_FIX.md` - This file

---

## Risk Assessment

**Risk Level:** Very Low

**Reasoning:**
- Simple alias mapping correction
- No database schema changes
- No API contract changes
- Backend restart required (standard procedure)
- Easy rollback (revert one file)

**Testing Required:** Manual functional testing (15 minutes)

---

**Last Updated:** December 3, 2026 at 11:23 AM  
**Backend Status:** ✅ Running with FIXED code  
**Next Action:** MANUAL TESTING (see instructions above)  
**Expected Result:** Lock/Unlock works for all machines without errors
