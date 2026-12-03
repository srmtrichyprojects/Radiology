# Auto Rotate & Full-Screen Testing Guide

## Quick Testing Steps

### Test 1: 30-Second Auto Rotate Timing ⏱️

**Setup:**
1. Navigate to Waiting Display page
2. Have a stopwatch or timer ready
3. Click "Auto rotate" button

**Verification:**
```
Time    Expected Room
0:00    CT Scan Room 1
0:30    Mammography Room 1
1:00    MRI Room 1
1:30    Ultrasound Room 1
2:00    X-Ray Room 1
2:30    CT Scan Room 1 (loop)
```

**Pass Criteria:**
✅ Each room displays for 30 seconds (±1 second acceptable)
✅ Rooms cycle in correct order
✅ Patient list updates for each room
✅ No skipped or repeated rooms

**Expected Console Output:**
```
AUTO ROTATE STARTED
CURRENT ROOM: CT Scan Room 1
(after 30s) CURRENT ROOM: Mammography Room 1
(after 30s) CURRENT ROOM: MRI Room 1
(after 30s) CURRENT ROOM: Ultrasound Room 1
(after 30s) CURRENT ROOM: X-Ray Room 1
(after 30s) CURRENT ROOM: CT Scan Room 1
```

---

### Test 2: Full-Screen Mode - Hide Navigation 🖥️

**Steps:**
1. Normal mode: Count room navigation buttons (should be 6)
2. Click "Full Screen Display" button in header
3. Observe layout changes

**Expected Results:**

**Before Full-Screen:**
```
┌──────────────────────────────────────┐
│ [Auto rotate] [CT] [Mam] [MRI]      │ ← 6 buttons visible
│              [US] [X-Ray]            │
├──────────────────────────────────────┤
│        PLEASE WAIT                   │
│    ULTRASOUND ROOM 1                 │
├──────────────────────────────────────┤
│  Next 5 Patients Waiting Card        │
└──────────────────────────────────────┘
```

**After Full-Screen:**
```
┌──────────────────────────────────────┐
│                                      │ ← Room navigation HIDDEN
│        PLEASE WAIT                   │
│    ULTRASOUND ROOM 1                 │ ← Room name still visible
├──────────────────────────────────────┤
│  Next 5 Patients Waiting Card        │
│  - Ultrasound Room 1                 │ ← Room name in header
└──────────────────────────────────────┘
```

**Pass Criteria:**
✅ All 6 room buttons hidden
✅ PLEASE WAIT card visible with room name
✅ Patient card visible with room name in header
✅ Patient data still displays
✅ No layout breaks or overflow

---

### Test 3: Exit Full-Screen - Restore Navigation 🔙

**Steps:**
1. Enter full-screen mode (Test 2)
2. Press ESC key OR click exit full-screen button
3. Observe layout restoration

**Pass Criteria:**
✅ Room navigation reappears (all 6 buttons)
✅ Active room still highlighted
✅ Normal layout restored
✅ No visual glitches

---

### Test 4: Auto Rotate in Full-Screen Mode 🔄🖥️

**This is the critical integration test!**

**Steps:**
1. Normal mode: Click "Auto rotate"
2. Wait for CT Scan Room 1 to display
3. Click "Full Screen Display"
4. Use stopwatch to time room changes
5. Observe for 2-3 minutes

**Expected Behavior:**
```
Time    Room in Full-Screen           Patient List Updates
0:00    CT Scan Room 1               CT patients visible
0:30    Mammography Room 1           Mammography patients visible
1:00    MRI Room 1                   MRI patients visible
1:30    Ultrasound Room 1            Ultrasound patients visible
2:00    X-Ray Room 1                 X-Ray patients visible
2:30    CT Scan Room 1               CT patients visible (loop)
```

**Pass Criteria:**
✅ Auto rotate continues in full-screen
✅ Rooms switch every 30 seconds
✅ Room navigation remains hidden
✅ PLEASE WAIT card updates room name
✅ Patient card header updates room name
✅ Patient list updates for each room
✅ No manual intervention needed

**Visual Verification:**
- Watch the PLEASE WAIT card - room name should change
- Watch the patient card header - should say "Next 5 Patients Waiting – [Room Name]"
- Watch the patient rows - different patients for different rooms

---

### Test 5: Manual Stop Auto Rotate ⏸️

**Steps:**
1. Start auto rotate
2. Wait for 1-2 room changes
3. Click any specific room button (e.g., "MRI Room 1")
4. Observe

**Expected Results:**
- Auto rotate stops immediately
- Selected room becomes active (highlighted)
- "Auto rotate" button loses highlight
- Room stays on selection (no more switching)

**Console Output:**
```
AUTO ROTATE STOPPED
CURRENT ROOM: MRI Room 1
```

**Pass Criteria:**
✅ Auto rotate stops on manual selection
✅ Selected room becomes active
✅ No more automatic room switches

---

### Test 6: Restart Auto Rotate 🔄

**Steps:**
1. Stop auto rotate (Test 5)
2. Wait 10 seconds (verify no switching)
3. Click "Auto rotate" button again
4. Observe restart

**Expected Behavior:**
- Auto rotate resumes from currently selected room
- After 30 seconds, switches to next room in sequence
- Example: If stopped on MRI, restart begins counting from MRI

**Pass Criteria:**
✅ Auto rotate restarts
✅ Begins from current room, not CT
✅ 30-second interval maintained

---

### Test 7: Patient Data Accuracy 👥

**While in full-screen with auto rotate active:**

**For Each Room:**
1. Note patient names displayed
2. Note token numbers
3. Note protocols

**Verification:**
- Check database or Queue Control for same room
- Verify patient names match
- Verify only waiting patients shown
- Verify maximum 5 patients

**Pass Criteria:**
✅ Real patient data (not "Unknown Patient")
✅ Correct room-specific filtering
✅ Actual token numbers
✅ Readable protocols
✅ Maximum 5 patients per room

---

### Test 8: Automatic Patient Removal 🔄

**Requires two browser windows:**

**Window 1: Waiting Display (Full-Screen, Auto Rotate Active)**
1. Enter full-screen mode
2. Start auto rotate
3. Wait for specific room (e.g., MRI Room 1)
4. Note first patient in list (e.g., "Anand Kumar - T-041")

**Window 2: Queue Control (Radiologist Dashboard)**
1. Navigate to Queue Control
2. Find the same patient (Anand Kumar, T-041, MRI)
3. Click to call that patient
4. Status changes to "Called"

**Back to Window 1 (Waiting Display):**
1. Wait up to 10 seconds (polling interval)
2. Observe patient list

**Expected Results:**
- Anand Kumar (T-041) disappears from list
- Next patient moves up to first position
- If there were 6+ patients, 6th patient now appears as 5th
- No manual refresh required
- Works even during auto rotate cycling

**Pass Criteria:**
✅ Called patient disappears within 10 seconds
✅ Next patient appears automatically
✅ Works in full-screen mode
✅ Works during auto rotate

---

### Test 9: Multiple Screen Sizes 📱💻

**Desktop (>1200px):**
- Full-screen uses entire screen
- Cards properly centered
- Protocol column alignment maintained

**Laptop (900-1200px):**
- Room navigation fits in one line
- Full-screen hides navigation
- Cards scale appropriately

**Tablet (600-900px):**
- Room buttons may scroll horizontally
- Full-screen still functional
- Touch-friendly controls

**Mobile (<600px):**
- Horizontal scroll for room buttons
- Full-screen may have limited support
- Touch gestures work

**Pass Criteria:**
✅ Responsive on all sizes
✅ No broken layouts
✅ Full-screen functional (where supported)

---

## Browser Compatibility Testing

### Chrome/Edge (Chromium)
- ✅ Full-screen API: Full support
- ✅ Auto rotate: Works perfectly
- ✅ ESC key: Exits full-screen

### Firefox
- ✅ Full-screen API: Full support
- ✅ Auto rotate: Works perfectly
- ✅ ESC key: Exits full-screen

### Safari (macOS)
- ✅ Full-screen API: Supported
- ✅ Auto rotate: Works perfectly
- ⚠️ May request permission for full-screen

### Safari (iOS)
- ⚠️ Full-screen API: Limited support
- ✅ Auto rotate: Works
- ℹ️ May fall back to viewport full-screen

### Edge Cases
- Multiple tabs open: Each tab independent
- Browser zoom: Layout adapts
- System display scaling: Handled by browser

---

## Performance Testing

### CPU Usage
**During Auto Rotate:**
- Normal: 1-2% CPU
- Full-Screen: 1-2% CPU (same)
- No increase in resource usage

### Memory Usage
**Check for Memory Leaks:**
1. Open browser DevTools → Performance
2. Start auto rotate
3. Let run for 10 minutes
4. Check memory graph

**Expected:** Flat line (no memory leaks)

### Timer Accuracy
**Use DevTools Performance Timeline:**
1. Record performance
2. Run auto rotate for 2-3 minutes
3. Analyze timer intervals

**Expected:** 30000ms ±200ms per interval

---

## Common Issues & Solutions

### Issue 1: Auto Rotate Not Stopping
**Symptom:** Clicking room button doesn't stop rotation

**Solution:**
1. Verify console shows "AUTO ROTATE STOPPED"
2. Check no JavaScript errors
3. Try clicking "Auto rotate" button to restart, then stop again

### Issue 2: Room Navigation Visible in Full-Screen
**Symptom:** Room buttons still visible

**Solution:**
1. Verify full-screen mode actually active
2. Check browser console for CSS errors
3. Verify `.is-fullscreen` class applied to container
4. Hard refresh (Ctrl+Shift+R)

### Issue 3: Timer Intervals Incorrect
**Symptom:** Rooms switching faster/slower than 30 seconds

**Solution:**
1. Check console timestamp differences
2. Verify `AUTO_ROTATE_INTERVAL_MS = 30000`
3. Restart application
4. Clear browser cache

### Issue 4: Patient List Not Updating
**Symptom:** Same patients show for all rooms

**Solution:**
1. Check database: Are there patients in multiple rooms?
2. Verify room IDs match between tokens and rooms
3. Check browser console for API errors
4. Verify polling interval working (10 seconds)

---

## Acceptance Criteria

### Must Pass All:

**Auto Rotate Timing:**
- [ ] 30 seconds per room (measured with stopwatch)
- [ ] All 5 rooms cycle in correct order
- [ ] Loops back to CT Scan Room 1 after X-Ray
- [ ] Patient lists update for each room

**Full-Screen Navigation:**
- [ ] All 6 room buttons hidden in full-screen
- [ ] Room name visible in PLEASE WAIT card
- [ ] Room name visible in patient card header
- [ ] Layout clean and professional

**Auto Rotate in Full-Screen:**
- [ ] Continues switching rooms every 30 seconds
- [ ] Room names update in both cards
- [ ] Patient lists update correctly
- [ ] No manual intervention needed

**Exit Full-Screen:**
- [ ] Room navigation reappears
- [ ] Normal layout restored
- [ ] Active room still highlighted

**Functionality Preserved:**
- [ ] Room-specific patient filtering
- [ ] Automatic patient removal (≤10 seconds)
- [ ] Actual patient data (no dummy data)
- [ ] Protocol column alignment maintained

---

## Sign-Off Template

```
Test Date: [Date]
Tester: [Name]
Browser: [Chrome/Firefox/Safari]
Screen Size: [Desktop/Tablet/Mobile]

✅ PASSED TESTS
- Test 1: Auto Rotate Timing (30 seconds)
- Test 2: Full-Screen Hide Navigation
- Test 3: Exit Full-Screen Restore
- Test 4: Auto Rotate in Full-Screen
- Test 5: Manual Stop Auto Rotate
- Test 6: Restart Auto Rotate
- Test 7: Patient Data Accuracy
- Test 8: Automatic Patient Removal
- Test 9: Responsive Design

❌ FAILED TESTS
- [None / List issues]

📝 NOTES
- [Any observations or comments]

Overall Status: [PASS / FAIL]
Approved for Production: [YES / NO]

Signature: ___________________
```

---

## Quick Verification Commands

**Check Auto Rotate Interval:**
```javascript
// In browser console
const interval = setInterval(() => console.log('30s'), 30000);
// Compare with actual room switches
```

**Check Full-Screen State:**
```javascript
// In browser console
document.fullscreenElement !== null
// Should be true when in full-screen
```

**Check Room Navigation Visibility:**
```javascript
// In browser console
document.querySelector('.wd-room-tabs').style.display
// Should be 'none' in full-screen
```

---

## Success Metrics

**Timing Accuracy:** 30 seconds ±1 second per room  
**Full-Screen UI:** 100% room navigation hidden  
**Auto Rotate Uptime:** Runs indefinitely without crashes  
**Patient Update Delay:** ≤10 seconds for called patients  
**Browser Support:** Chrome, Firefox, Safari (desktop)  

---

Ready for production when all acceptance criteria met! ✅
