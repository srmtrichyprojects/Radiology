# Waiting Display - Testing Checklist

## Pre-Test Setup

### 1. Restart Angular Application
```powershell
cd C:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\frontend-angular
ng serve --host 192.168.0.8 --port 4200
```

### 2. Open Browser
- URL: `http://192.168.0.8:4200/waiting-display`
- Open DevTools: Press F12
- Switch to Console tab

---

## Test 1: Room-Wise Filtering ✅

### CT Scan Room 1
- [ ] Click "CT Scan Room 1" tab
- [ ] Check console log shows:
  ```
  CURRENT ROOM: CT Scan Room 1 (Modality: ct)
  ```
- [ ] Verify displayed patients:
  - [ ] Token numbers are CT-related (e.g., CT-001, CT-002)
  - [ ] Protocols are CT scans (Brain Scan, Chest Scan, etc.)
  - [ ] NO X-Ray, MRI, Ultrasound, or Mammography patients

### Mammography Room 1
- [ ] Click "Mammography Room 1" tab
- [ ] Check console log shows:
  ```
  CURRENT ROOM: Mammography Room 1 (Modality: mammogram)
  ```
- [ ] Verify displayed patients:
  - [ ] Token numbers are Mammography-related (e.g., MAM-001)
  - [ ] Protocols are Breast Imaging
  - [ ] NO CT, X-Ray, MRI, or Ultrasound patients

### MRI Room 1
- [ ] Click "MRI Room 1" tab
- [ ] Check console log shows:
  ```
  CURRENT ROOM: MRI Room 1 (Modality: mri)
  ```
- [ ] Verify displayed patients:
  - [ ] Token numbers are MRI-related (e.g., MRI-001)
  - [ ] Protocols are MRI scans
  - [ ] NO CT, X-Ray, Ultrasound, or Mammography patients

### Ultrasound Room 1
- [ ] Click "Ultrasound Room 1" tab
- [ ] Check console log shows:
  ```
  CURRENT ROOM: Ultrasound Room 1 (Modality: ultrasound)
  ```
- [ ] Verify displayed patients:
  - [ ] Token numbers are Ultrasound-related (e.g., USG-001)
  - [ ] Protocols are Ultrasound scans (Abdomen, Pelvis, etc.)
  - [ ] NO CT, X-Ray, MRI, or Mammography patients

### X-Ray Room 1
- [ ] Click "X-Ray Room 1" tab
- [ ] Check console log shows:
  ```
  CURRENT ROOM: X-Ray Room 1 (Modality: xray)
  ```
- [ ] Verify displayed patients:
  - [ ] Token numbers are X-Ray-related (e.g., XR-001)
  - [ ] Protocols are X-Ray scans (Chest X-Ray, etc.)
  - [ ] NO CT, MRI, Ultrasound, or Mammography patients

---

## Test 2: Exactly 5 Patient Display ✅

### Empty Queue
- [ ] Select a room with 0 waiting patients
- [ ] Verify display shows: "No patients currently waiting"
- [ ] Check console shows:
  ```
  Room Filter Debug:
    - Filtered for this room: 0
    - Waiting status: 0
    - Displayed (max 5): 0
  ```

### 1-4 Patients Waiting
- [ ] Select a room with 1-4 waiting patients
- [ ] Verify exactly that many patients are displayed (no blank rows)
- [ ] Check console shows correct count
- [ ] Example for 3 patients:
  ```
  Room Filter Debug:
    - Filtered for this room: 3
    - Waiting status: 3
    - Displayed (max 5): 3
  ```

### Exactly 5 Patients Waiting
- [ ] Select a room with exactly 5 waiting patients
- [ ] Verify exactly 5 patients are displayed
- [ ] Check console shows:
  ```
  Room Filter Debug:
    - Filtered for this room: 5
    - Waiting status: 5
    - Displayed (max 5): 5
  ```

### 6+ Patients Waiting
- [ ] Select a room with 6 or more waiting patients
- [ ] Verify exactly 5 patients are displayed (not more)
- [ ] Verify these are the NEXT 5 in FIFO order (by priority and time)
- [ ] Check console shows:
  ```
  Room Filter Debug:
    - Filtered for this room: 8
    - Waiting status: 8
    - Displayed (max 5): 5
  ```

---

## Test 3: FIFO Queue Order ✅

### Setup Test Data
Create test tokens with different priorities and times:
- **P1 Priority:** Emergency patients (should show first)
- **P2 Priority:** Urgent patients (should show second)
- **P3 Priority:** Routine patients (should show last)

### Verification
- [ ] Select a room with mixed priority patients
- [ ] Verify display order:
  1. All P1 patients (oldest first)
  2. All P2 patients (oldest first)
  3. All P3 patients (oldest first)
- [ ] Check timestamps in console log sample token

---

## Test 4: Real-Time Updates ✅

### Setup
- [ ] Open Waiting Display on CT Scan Room 1
- [ ] Note current patient count (e.g., 3 patients)

### Create New Token
- [ ] In another browser tab, navigate to Token Generation
- [ ] Generate a new CT scan token with status "Waiting"
- [ ] Assign to room-ct301 with modality "ct"

### Verification
- [ ] Return to Waiting Display tab
- [ ] Wait up to 10 seconds (polling interval)
- [ ] Verify new patient appears in the list
- [ ] Check console shows updated count:
  ```
  Room Filter Debug:
    - Filtered for this room: 4  (was 3)
    - Waiting status: 4
    - Displayed (max 5): 4
  ```

---

## Test 5: Auto-Rotation ✅

### Start Auto-Rotation
- [ ] Click "Auto rotate" button
- [ ] Verify button is highlighted/active

### Monitor Rotation
- [ ] Wait 30 seconds
- [ ] Verify display switches to next room (Mammography Room 1)
- [ ] Wait another 30 seconds
- [ ] Verify display switches to MRI Room 1
- [ ] Continue monitoring:
  - [ ] Ultrasound Room 1 appears
  - [ ] X-Ray Room 1 appears
  - [ ] Returns to CT Scan Room 1 (loop complete)

### Verify Each Room Shows Correct Patients
- [ ] During rotation, each room shows only its modality patients
- [ ] Console logs update correctly for each room

### Stop Auto-Rotation
- [ ] Click any specific room tab (e.g., "CT Scan Room 1")
- [ ] Verify "Auto rotate" button is no longer highlighted
- [ ] Verify display stays on selected room (doesn't auto-switch)

---

## Test 6: Cross-Modality Contamination ✅

### Create Mixed Tokens
Ensure test database has:
- [ ] 5 CT scan tokens (waiting) for room-ct301
- [ ] 5 X-Ray tokens (waiting) for room-xray201
- [ ] 5 MRI tokens (waiting) for room-mri401
- [ ] 5 Ultrasound tokens (waiting) for room-usg101
- [ ] 5 Mammography tokens (waiting) for room-mam501

### Verify Strict Isolation
- [ ] CT Scan Room 1: Shows ONLY CT tokens (not X-Ray, MRI, etc.)
- [ ] X-Ray Room 1: Shows ONLY X-Ray tokens (not CT, MRI, etc.)
- [ ] MRI Room 1: Shows ONLY MRI tokens (not CT, X-Ray, etc.)
- [ ] Ultrasound Room 1: Shows ONLY Ultrasound tokens (not CT, X-Ray, etc.)
- [ ] Mammography Room 1: Shows ONLY Mammography tokens (not CT, X-Ray, etc.)

### Check Console Logs
For each room, verify console shows:
```
Room Filter Debug:
  - Total tokens in system: 25
  - Filtered for this room: 5  ← Should be ONLY that modality
  - Waiting status: 5
  - Displayed (max 5): 5
```

---

## Test 7: Patient Information Display ✅

### Verify Display Fields
For each patient in the "Next 5 Patients" list:
- [ ] **Patient Name:** Shows actual name (not "Unknown Patient")
- [ ] **Token:** Shows correct token number (e.g., CT-001)
- [ ] **Protocol:** Shows meaningful protocol name (e.g., "Brain Scan", not raw ID)

### Check Various Data Sources
Test with tokens from different sources:
- [ ] Supabase-sourced tokens (nested `patients` object)
- [ ] .NET backend tokens (direct patient fields)
- [ ] Tokens with missing patient data (should show "Unknown Patient")

### Protocol Name Mapping
Verify protocol names are readable:
- [ ] "Brain Scan" (not "proto-ct-brain-001")
- [ ] "Chest Scan" (not "proto-xray-chest-pa")
- [ ] "Abdomen Scan" (not "proto-usg-abdomen-01")

---

## Test 8: Edge Cases ✅

### Missing Room/Modality Assignment
- [ ] Create a token with `room_id = null`
- [ ] Verify it does NOT appear in any room
- [ ] Create a token with `modality_id = null`
- [ ] Verify it does NOT appear in any room

### Wrong Room Assignment
- [ ] Create a CT token assigned to X-Ray room (room-xray201)
- [ ] Check CT Scan Room 1: Should NOT show this patient
- [ ] Check X-Ray Room 1: Should NOT show this patient (wrong modality)

### Status Filter
- [ ] Create tokens with status "completed" or "cancelled"
- [ ] Verify they do NOT appear in any room's waiting list
- [ ] Only tokens with status "waiting" should be displayed

### Previous Day Tokens
- [ ] Create tokens with `sequence_date` from yesterday
- [ ] Verify they do NOT appear in today's waiting display
- [ ] Only today's tokens should be displayed

---

## Test 9: Performance and Responsiveness ✅

### Load Testing
- [ ] Create 50+ waiting tokens across all rooms
- [ ] Verify display still responsive
- [ ] Each room shows exactly 5 patients (not all 50)
- [ ] Switching rooms is instant

### Network Latency
- [ ] Simulate slow network (Chrome DevTools → Network → Slow 3G)
- [ ] Verify display doesn't freeze
- [ ] Fallback data loads immediately
- [ ] Real data loads within timeout (5 seconds)

### Browser Refresh
- [ ] Refresh page (F5)
- [ ] Verify data loads correctly
- [ ] Verify last selected room is remembered (or defaults to CT Room 1)

---

## Test 10: Console Debugging ✅

### Check Console Logs
For each room selection, verify console shows:

```
CURRENT ROOM: CT Scan Room 1 (Modality: ct)
Room Filter Debug:
  - Total tokens in system: 25
  - Filtered for this room: 8
  - Waiting status: 5
  - Displayed (max 5): 5

Sample room token: {
  id: "token-123",
  token_number: "CT-001",
  room_id: "room-ct301",
  modality_id: "ct",
  status: "waiting",
  patient_name: "John Doe",
  protocol_id: "proto-ct-brain"
}
```

### Verify No Errors
- [ ] No red errors in console
- [ ] No "undefined" or "null" reference errors
- [ ] No CORS errors (should be fixed from previous update)
- [ ] No network errors (unless intentionally testing offline mode)

---

## Success Criteria Summary

| Test | Expected Result | Status |
|------|----------------|--------|
| Room-wise filtering | Each room shows only its modality patients | [ ] PASS / [ ] FAIL |
| Exactly 5 patients | Maximum 5 displayed, fewer if less available | [ ] PASS / [ ] FAIL |
| FIFO order | Correct priority + time ordering | [ ] PASS / [ ] FAIL |
| Real-time updates | New tokens appear within 10 seconds | [ ] PASS / [ ] FAIL |
| Auto-rotation | Rooms switch every 30 seconds | [ ] PASS / [ ] FAIL |
| Cross-modality isolation | No wrong-modality patients | [ ] PASS / [ ] FAIL |
| Patient information | Names, tokens, protocols display correctly | [ ] PASS / [ ] FAIL |
| Edge cases | Missing data handled gracefully | [ ] PASS / [ ] FAIL |
| Performance | Responsive with 50+ tokens | [ ] PASS / [ ] FAIL |
| Console debugging | Logs show correct filtering stats | [ ] PASS / [ ] FAIL |

---

## Final Verification

### Overall System Health
- [ ] All rooms display correctly
- [ ] No cross-modality contamination
- [ ] Exactly 5 patients maximum per room
- [ ] FIFO queue order maintained
- [ ] Real-time updates working
- [ ] Auto-rotation working
- [ ] Console logs provide useful debug info
- [ ] No errors in console
- [ ] Performance is acceptable

### Sign-Off
- **Tested By:** ___________________________
- **Date:** ___________________________
- **Result:** [ ] ✅ ALL TESTS PASSED / [ ] ❌ ISSUES FOUND (see notes below)

### Notes / Issues Found
```
(Record any issues, unexpected behavior, or areas needing improvement)




```

---

## Quick Testing Commands

```powershell
# Restart Angular
cd C:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\frontend-angular
ng serve --host 192.168.0.8 --port 4200

# Check if backend is running
netstat -ano | findstr :5001

# Open browser to Waiting Display
start http://192.168.0.8:4200/waiting-display
```

---

**For detailed troubleshooting, refer to `WAITING_DISPLAY_FIX_SUMMARY.md`**
