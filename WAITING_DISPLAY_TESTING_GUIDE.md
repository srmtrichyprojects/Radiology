# Waiting Display Testing Guide

## Quick Start Testing

### 1. Start the Application

**Backend:**
```bash
cd backend/Radiology.Api
dotnet run
```
Verify: API running on http://localhost:5001

**Frontend:**
```bash
cd frontend-angular
npm start
```
Verify: Application running on http://localhost:4200

### 2. Navigate to Waiting Display

1. Login as Receptionist
2. Click "Waiting Display" in sidebar
3. Or navigate directly: http://localhost:4200/waiting-display

---

## Visual Verification Tests

### Test 1: Room Navigation Layout
**Expected:**
- All 6 buttons in ONE horizontal row
- Order: Auto rotate, CT Scan Room 1, Mammography Room 1, MRI Room 1, Ultrasound Room 1, X-Ray Room 1
- No line breaks on desktop (≥900px width)
- Horizontal scrolling appears on mobile (<900px width)

**Pass Criteria:**
✅ Single row visible
✅ All 6 buttons present
✅ No wrapping on desktop

---

### Test 2: Please Wait Card
**Expected:**
- Dark green background card
- "PLEASE WAIT" heading in cyan/teal color
- "The next patient will be called shortly." message
- Room name in large white uppercase text (e.g., "MRI ROOM 1")
- Located directly below room navigation

**Pass Criteria:**
✅ Card displays correctly
✅ Room name matches selected room

---

### Test 3: Next 5 Patients Waiting Card
**Expected:**
- White card with rounded corners
- Dark green header with "Next 5 Patients Waiting – [Room Name]"
- Centered on page
- Width approximately 70-75% of content area on desktop
- Three columns: Patient Name | Token | Protocol
- Light green header row
- Token numbers in rounded green badges
- Up to 5 patient rows visible

**Pass Criteria:**
✅ Card appears below Please Wait card
✅ Card is centered and reduced width (not full width)
✅ Green header with correct title
✅ Table has 3 columns with proper alignment
✅ Token badges are green and rounded

---

## Functional Tests

### Test 4: Room Selection
**Steps:**
1. Click "CT Scan Room 1"
2. Observe patient list updates
3. Click "MRI Room 1"
4. Observe patient list updates again

**Expected:**
- Active room button shows teal highlight
- Please Wait card shows selected room name
- Next 5 Patients card title updates with room name
- Patient list shows only patients for selected room
- Different rooms show different patients

**Pass Criteria:**
✅ Room selection works
✅ Patient list updates correctly per room
✅ No patients from other rooms appear

---

### Test 5: Auto Rotate
**Steps:**
1. Click "Auto rotate" button
2. Wait and observe room changes every 5 seconds
3. Verify order: CT → Mammography → MRI → Ultrasound → X-Ray → (repeat)

**Expected:**
- Auto rotate button shows teal highlight
- Rooms cycle automatically
- Each room displays for 5 seconds
- Patient list updates for each room
- Smooth transitions

**Pass Criteria:**
✅ Auto rotation starts
✅ All 5 rooms cycle in order
✅ Patient lists update correctly

---

### Test 6: Manual Selection Stops Auto Rotate
**Steps:**
1. Start auto rotate
2. Wait for 1-2 room changes
3. Manually click "MRI Room 1"

**Expected:**
- Auto rotate stops
- MRI Room 1 stays selected
- Auto rotate button loses teal highlight
- MRI Room 1 button gains teal highlight

**Pass Criteria:**
✅ Auto rotate stops on manual selection
✅ Selected room remains active

---

### Test 7: Actual Patient Data Display
**Steps:**
1. Select a room (e.g., X-Ray Room 1)
2. Check patient names, tokens, protocols

**Expected:**
- Real patient names from database (not "Unknown Patient" or dummy data)
- Token numbers match actual tokens (e.g., T-001, T-042)
- Protocols show readable names (e.g., "Chest X-Ray", "Brain Scan")
- Maximum 5 patients displayed

**Pass Criteria:**
✅ Patient names are real
✅ Token numbers are correct
✅ Protocols are readable
✅ Count ≤ 5 patients

---

### Test 8: Room-Specific Filtering
**Setup:** Ensure database has patients in multiple rooms

**Steps:**
1. Select "MRI Room 1"
2. Note which patients appear
3. Select "CT Scan Room 1"  
4. Note which patients appear

**Expected:**
- MRI patients only appear when MRI Room 1 selected
- CT patients only appear when CT Scan Room 1 selected
- No patient appears in multiple room lists
- Each room shows independent patient set

**Pass Criteria:**
✅ Patients filtered by room correctly
✅ No cross-room contamination

---

### Test 9: Automatic Patient Removal (Critical Test)

**Setup:** Requires two browser windows/tabs:
- Window 1: Waiting Display (Receptionist)
- Window 2: Queue Control (Radiologist role)

**Steps:**
1. Open Waiting Display, select a room (e.g., MRI Room 1)
2. Note the first patient in the "Next 5 Patients" list (e.g., "Anand Kumar - T-041")
3. Open Queue Control in another window
4. Find the same patient (Anand Kumar, T-041, MRI Room 1)
5. Click the "Call Patient" button for that patient
6. Return to Waiting Display window
7. Wait up to 10 seconds (polling interval)

**Expected:**
- After ≤10 seconds, Anand Kumar (T-041) disappears from the list
- The 2nd patient moves to 1st position
- If there were 6+ waiting patients, the 6th patient now appears as 5th
- Total count decreases by 1
- No manual refresh required

**Pass Criteria:**
✅ Called patient disappears within 10 seconds
✅ Next patient automatically moves up
✅ List updates without manual refresh

---

### Test 10: Empty State
**Steps:**
1. Select a room with no waiting patients
2. Or call all patients from a room via Queue Control

**Expected:**
- "No patients currently waiting" message displays
- Table headers still visible
- No empty rows with placeholder data

**Pass Criteria:**
✅ Empty state message appears
✅ No dummy/placeholder patients shown

---

## Edge Case Tests

### Test 11: Only 1-3 Patients Waiting
**Steps:**
1. Find or create a room with only 1-3 waiting patients

**Expected:**
- Shows only actual number of patients (not 5 empty rows)
- Empty state does NOT appear
- Table displays correctly with fewer rows

**Pass Criteria:**
✅ Displays only actual patient count
✅ No empty rows

---

### Test 12: Patient Priority Ordering
**Setup:** Have patients with different priorities in same room

**Steps:**
1. Select room with P1, P2, P3 patients
2. Observe order in list

**Expected:**
- P1 (Emergency) patients appear first
- P2 (Clinical) patients appear second
- P3 (Routine) patients appear third
- Within same priority, earlier queue entry time appears first

**Pass Criteria:**
✅ Priority ordering correct (P1 > P2 > P3)
✅ Time ordering correct within priority

---

### Test 13: New Patient Registration
**Steps:**
1. Note current patient list in Waiting Display
2. Register a new patient for the same room via OPD Booking
3. Wait up to 10 seconds
4. Check if new patient appears

**Expected:**
- New patient appears in list after polling
- Patient positioned according to priority and time
- If list was full (5 patients), older patient may not appear

**Pass Criteria:**
✅ New patient appears automatically
✅ Correct position in queue

---

### Test 14: Responsive Design - Mobile
**Steps:**
1. Resize browser window to mobile width (<900px)
2. Or test on actual mobile device

**Expected:**
- Room buttons: horizontal scrollable row
- Please Wait card: responsive text sizing
- Next 5 Patients card: width increases to 90%
- Table columns: remain visible (may be tighter)
- All text readable

**Pass Criteria:**
✅ Layout adapts to mobile
✅ All content accessible
✅ No horizontal overflow (except room buttons)

---

### Test 15: Fullscreen Mode
**Steps:**
1. Click "Full Screen Display" button in header
2. Observe layout
3. Press ESC to exit

**Expected:**
- Application enters browser fullscreen
- All content scales appropriately
- Exit fullscreen button works
- ESC key exits fullscreen

**Pass Criteria:**
✅ Fullscreen mode works
✅ Layout remains correct
✅ Exit works properly

---

## Database Verification

### Query 1: Check Waiting Patients for Room
```sql
SELECT 
  t.token_number,
  p.name AS patient_name,
  t.protocol_id,
  t.priority,
  t.status,
  t.room_id
FROM tokens t
LEFT JOIN patients p ON p.id = t.patient_id
WHERE t.room_id = 'room-mri401'
  AND t.status = 'waiting'
  AND t.sequence_date = CURRENT_DATE
ORDER BY 
  CASE t.priority
    WHEN 'P1' THEN 1
    WHEN 'P2' THEN 2
    WHEN 'P3' THEN 3
    ELSE 4
  END,
  t.queue_entered_at,
  t.created_at
LIMIT 5;
```

Compare results with Waiting Display for MRI Room 1.

### Query 2: Verify Status After Patient Called
```sql
-- Before calling
SELECT status FROM tokens WHERE token_number = 'T-042';
-- Expected: waiting

-- After calling from Queue Control
SELECT status FROM tokens WHERE token_number = 'T-042';
-- Expected: called

-- Check Waiting Display - patient should be gone
```

---

## Common Issues & Solutions

### Issue 1: "Unknown Patient" appears
**Cause:** Patient relation not fetched or patient_id missing
**Solution:** 
1. Check database: `SELECT patient_id FROM tokens WHERE token_number = 'T-XXX';`
2. Verify patient exists: `SELECT * FROM patients WHERE id = [patient_id];`
3. Ensure Supabase query includes `patients (name, uhid)`

### Issue 2: Patient doesn't disappear after calling
**Cause:** Polling delay or status not updating
**Solution:**
1. Check database: Status should change to 'called'
2. Wait full 10 seconds (polling interval)
3. Check browser console for errors
4. Verify Queue Control updated the status correctly

### Issue 3: Wrong patients shown for room
**Cause:** Room filtering issue
**Solution:**
1. Check token.room_id matches expected room
2. Verify room configuration in DISPLAY_ROOMS array
3. Check database: `SELECT room_id FROM tokens WHERE token_number = 'T-XXX';`

### Issue 4: Empty state always shows
**Cause:** No waiting patients or query issue
**Solution:**
1. Check database: Are there waiting patients for today?
2. Verify sequence_date = CURRENT_DATE
3. Check status filter: Must be 'waiting'

### Issue 5: Protocol shows as "General Scan"
**Cause:** protocol_id is null or not matching patterns
**Solution:**
1. Check database: `SELECT protocol_id FROM tokens WHERE id = 'TK-XXX';`
2. Update protocol ID mapping in `nextFiveWaitingPatients` getter
3. Or ensure protocols are set during OPD Booking

---

## Success Criteria Summary

### Visual Requirements
✅ Single horizontal row of 6 room buttons
✅ Please Wait card with correct styling
✅ Next 5 Patients card: reduced width (72%), centered, green header
✅ Table: 3 columns, light green header, green token badges
✅ Responsive design on mobile

### Functional Requirements
✅ Auto rotate cycles through rooms every 5 seconds
✅ Manual room selection stops auto rotate
✅ Patient list updates per room selection
✅ Actual patient data from database (no dummy data)
✅ Room-specific filtering (patients only in their room)
✅ Maximum 5 waiting patients displayed
✅ Automatic removal when patient called (≤10 seconds)
✅ Priority-based ordering (P1 > P2 > P3 > P4)
✅ Empty state when no patients waiting

### Preservation Requirements
✅ All existing functionality preserved
✅ No backend changes required
✅ No database migrations needed
✅ Other dashboards unchanged

---

## Sign-Off Checklist

Before marking complete:

- [ ] All 15 functional tests passed
- [ ] Automatic patient removal verified (Test 9 - critical)
- [ ] Room-specific filtering verified (Test 8)
- [ ] Actual patient data displayed (Test 7)
- [ ] Auto rotate working correctly (Tests 5-6)
- [ ] Responsive design verified (Test 14)
- [ ] Database queries match displayed data
- [ ] No console errors during testing
- [ ] No "Unknown Patient" or dummy data
- [ ] Build completed successfully (0 errors)

---

## Reporting Results

Please provide test results in this format:

```
Test Results - Waiting Display Redesign
Date: [Date]
Tester: [Name]

✅ PASSED
- Test 1: Room Navigation Layout
- Test 2: Please Wait Card
- Test 3: Next 5 Patients Card
- ...

❌ FAILED
- Test X: [Issue description]

🔧 ISSUES FOUND
1. [Issue description]
2. [Issue description]

📊 DATABASE VERIFICATION
- Query 1 results: [Match/Don't match displayed data]
- Status transitions: [Working/Not working]

📱 RESPONSIVE TESTING
- Desktop (>900px): [Pass/Fail]
- Mobile (<900px): [Pass/Fail]

Overall Status: [PASS / FAIL / PARTIAL]
```
