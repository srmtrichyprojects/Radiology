# Machine Lock/Unlock Fix Summary

## Problem
Admin → Resources → Machine Lock/Unlock functionality was failing with error:
```
Machine 'MAC-CT-1' not found.
Machine 'MAC-XR-1' not found.
Machine 'MAC-USG-1' not found.
Machine 'MAC-MRI-1' not found.
Machine 'MAC-MAM-1' not found.
```

## Root Cause
**Database ID Format Mismatch**

The `MachineIdAliases` dictionary in `ResourceService.cs` was mapping frontend display IDs to incorrect database IDs:

**INCORRECT (Before Fix):**
```csharp
MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
{
    { "MAC-CT-1", "MCH-CT-01" },   // ❌ Database has "mach-ct01", not "MCH-CT-01"
    { "MAC-MAM-1", "MCH-MAM-01" }, // ❌ Database has "mach-mam01"
    { "MAC-MRI-1", "MCH-MRI-01" }, // ❌ Database has "mach-mri01"
    { "MAC-USG-1", "MCH-USG-01" }, // ❌ Database has "mach-usg01"
    { "MAC-XR-1", "MCH-XR-01" },   // ❌ Database has "mach-xray01"
    ...
};
```

**Actual Database IDs (PostgreSQL):**
```sql
SELECT "Id" FROM machines;
-----------
mach-ct01
mach-mam01
mach-mri01
mach-usg01
mach-xray01
mach-dop01
```

**Flow:**
1. Frontend sends: `machineId=MAC-CT-1`
2. `FindMachineAsync("MAC-CT-1")` tries direct match → NOT FOUND
3. Alias lookup: `MAC-CT-1` → `MCH-CT-01`
4. Database query: `WHERE LOWER(Id) = 'mch-ct-01'` → NOT FOUND (actual ID is `mach-ct01`)
5. Returns NULL → "Machine 'MAC-CT-1' not found"

## Solution
Updated `MachineIdAliases` dictionary to map to **actual database IDs**:

**CORRECT (After Fix):**
```csharp
private static readonly Dictionary<string, string> MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
{
    { "MAC-CT-1", "mach-ct01" },     // ✅ Correct
    { "MAC-MAM-1", "mach-mam01" },   // ✅ Correct
    { "MAC-MRI-1", "mach-mri01" },   // ✅ Correct
    { "MAC-USG-1", "mach-usg01" },   // ✅ Correct
    { "MAC-XR-1", "mach-xray01" },   // ✅ Correct
    { "mach-ct01", "mach-ct01" },    // ✅ Identity mapping
    { "mach-mam01", "mach-mam01" },
    { "mach-mri01", "mach-mri01" },
    { "mach-usg01", "mach-usg01" },
    { "mach-xray01", "mach-xray01" },
};
```

## Files Modified
1. **backend/Radiology.Infrastructure/Services/ResourceService.cs**
   - Lines 76-86: Fixed `MachineIdAliases` dictionary mappings

## Verification
All machines tested successfully:
- ✅ MAC-CT-1 (CT Scanner) - Lock/Unlock working
- ✅ MAC-XR-1 (X-Ray) - Lock/Unlock working
- ✅ MAC-USG-1 (Ultrasound) - Lock/Unlock working
- ✅ MAC-MRI-1 (MRI) - Lock/Unlock working
- ✅ MAC-MAM-1 (Mammography) - Lock/Unlock working

## Investigation Method
Created temporary diagnostic endpoint `/api/machines/debug/{id}` that revealed:
- Database actual IDs: `mach-ct01`, `mach-usg01`, etc.
- Alias mappings were pointing to `MCH-CT-01`, `MCH-USG-01`, etc.
- Mismatch between expected and actual database values

Diagnostic endpoint removed after fix confirmed.

## Related Components
- **Frontend Display IDs**: MAC-CT-1, MAC-XR-1, etc. (transformed by `ToCanonicalId`)
- **Database Storage IDs**: mach-ct01, mach-xray01, etc.
- **Alias Resolution**: `FindMachineAsync` uses `MachineIdAliases` for ID translation
- **API Endpoint**: `POST /api/machines/set-lock?machineId={id}`
- **Workflow**: Admin lock approval, audit logs preserved

## Lessons Learned
1. **Database-first investigation** was correct approach after multiple speculative fixes failed
2. **Direct database inspection** revealed actual ID format vs. assumed format
3. **Diagnostic endpoints** provided real-time visibility into runtime behavior
4. **Case-insensitive lookups** still require matching the actual string value
