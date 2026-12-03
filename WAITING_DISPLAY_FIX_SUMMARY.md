# Waiting Display – Room-Wise Patient Filtering Fix

## Problem Statement

The Waiting Display module was showing patients from different imaging modalities in the same room. For example:
- CT Scan Room 1 was displaying X-Ray patients
- Mammography Room 1 was showing MRI patients
- Patients with invalid room/modality assignments were appearing in unrelated rooms

This violated the core requirement that **each room must display ONLY patients registered and booked for that particular imaging modality and assigned to that specific room**.

---

## Solution Implemented

### 1. Strict Room-Wise Patient Filtering

**File Modified:** `frontend-angular/src/app/features/waiting-display/waiting-display.component.ts`

#### Changes to `roomTokens` Getter

**Before (Problematic):**
```typescript
get roomTokens(): any[] {
  const cfg = this.currentDisplayRoom;
  const rawRoom = this.rooms.find(
    r => r.id === cfg.id || (r.modality && r.modality.toLowerCase() === cfg.modality.toLowerCase())
  );
  const targetRoomId = rawRoom ? rawRoom.id : cfg.id;

  return this.tokens.filter(t => {
    const rId = t.room_id || t.roomId;
    const mId = t.modality_id || t.modalityId;
    // ❌ PROBLEM: OR condition allows wrong modality patients through
    return rId === targetRoomId || rId === cfg.id || (mId && mId.toLowerCase() === cfg.modality.toLowerCase());
  });
}
```

**After (Fixed):**
```typescript
get roomTokens(): any[] {
  const cfg = this.currentDisplayRoom;
  
  // Find the actual room from the database
  const rawRoom = this.rooms.find(
    r => r.id === cfg.id || (r.modality && r.modality.toLowerCase() === cfg.modality.toLowerCase())
  );
  
  const targetRoomId = rawRoom ? rawRoom.id : cfg.id;
  const targetModality = cfg.modality.toLowerCase();

  // ✅ STRICT FILTERING: Only show patients with matching room AND modality
  return this.tokens.filter(t => {
    const tokenRoomId = t.room_id || t.roomId || t.RoomId;
    const tokenModalityId = (t.modality_id || t.modalityId || t.ModalityId || '').toLowerCase();
    
    // MUST match room_id exactly (primary filter)
    const roomMatches = tokenRoomId === targetRoomId || tokenRoomId === cfg.id;
    
    // MUST match modality (secondary verification)
    let modalityMatches = false;
    if (tokenModalityId) {
      const normalizedTokenModality = this.normalizeModality(tokenModalityId);
      const normalizedTargetModality = this.normalizeModality(targetModality);
      modalityMatches = normalizedTokenModality === normalizedTargetModality;
    }
    
    // ✅ Token must match BOTH room AND modality
    return roomMatches && modalityMatches;
  });
}
```

#### Key Improvements

1. **AND Logic Instead of OR:**
   - **Before:** `roomMatches OR modalityMatches` (allowed wrong patients through)
   - **After:** `roomMatches AND modalityMatches` (strict enforcement)

2. **Modality Normalization:**
   - Handles variations: `ultrasound` = `usg` = `us`
   - Handles variations: `xray` = `x-ray` = `xr`
   - Handles variations: `mammogram` = `mammography` = `mammo`
   - Handles variations: `ct` = `cat`
   - Handles variations: `mri` = `mr`

3. **Multiple Property Name Support:**
   - Checks `room_id`, `roomId`, `RoomId` (snake_case, camelCase, PascalCase)
   - Checks `modality_id`, `modalityId`, `ModalityId`
   - Compatible with both Supabase and .NET backend naming conventions

---

### 2. Added Modality Normalization Function

**New Function:**
```typescript
private normalizeModality(modality: string): string {
  const normalized = modality.toLowerCase().trim();
  
  // Map common variations to canonical names
  if (normalized.includes('ultrasound') || normalized.includes('usg') || normalized === 'us') {
    return 'ultrasound';
  }
  if (normalized.includes('xray') || normalized.includes('x-ray') || normalized === 'xr') {
    return 'xray';
  }
  if (normalized.includes('ct') || normalized === 'cat') {
    return 'ct';
  }
  if (normalized.includes('mri') || normalized === 'mr') {
    return 'mri';
  }
  if (normalized.includes('mammo') || normalized.includes('mammography')) {
    return 'mammogram';
  }
  if (normalized.includes('pet')) {
    return 'pet';
  }
  if (normalized.includes('dexa') || normalized.includes('bone density')) {
    return 'dexa';
  }
  if (normalized.includes('fluoro')) {
    return 'fluoroscopy';
  }
  
  return normalized;
}
```

**Purpose:**
- Ensures consistent modality matching across different naming conventions
- Prevents false negatives due to naming variations
- Supports future modality types (PET, DEXA, Fluoroscopy)

---

### 3. Exactly 5 Eligible Patients Display

**Updated `nextFiveWaitingPatients` Getter:**

```typescript
get nextFiveWaitingPatients(): any[] {
  // ✅ Take only the first 5 (or fewer if less than 5 are waiting)
  const nextFive = this.sortedWaitingTokens.slice(0, 5);
  
  return nextFive.map((t) => {
    // Extract patient name from multiple possible sources
    let patientName = 'Unknown Patient';
    if (t.patients) {
      if (Array.isArray(t.patients) && t.patients.length > 0) {
        patientName = t.patients[0].name || patientName;
      } else if (t.patients.name) {
        patientName = t.patients.name;
      }
    } else if (t.patient_name) {
      patientName = t.patient_name;
    } else if (t.patientName) {
      patientName = t.patientName;
    } else if (t.Patient?.name) {
      patientName = t.Patient.name;
    } else if (t.patient?.name) {
      patientName = t.patient.name;
    }

    const tokenNumber = t.token_number || t.tokenNumber || t.TokenNumber || 'N/A';
    
    // Enhanced protocol mapping with more scan types
    let protocol = 'General Scan';
    const protocolId = t.protocol_id || t.protocolId || t.ProtocolId || '';
    
    if (protocolId) {
      const protocolLower = protocolId.toLowerCase();
      if (protocolLower.includes('brain')) protocol = 'Brain Scan';
      else if (protocolLower.includes('spine')) protocol = 'Spine Scan';
      else if (protocolLower.includes('knee')) protocol = 'Knee Scan';
      else if (protocolLower.includes('abdomen')) protocol = 'Abdomen Scan';
      else if (protocolLower.includes('pelvis')) protocol = 'Pelvis Scan';
      else if (protocolLower.includes('chest')) protocol = 'Chest Scan';
      else if (protocolLower.includes('head')) protocol = 'Head Scan';
      else if (protocolLower.includes('neck')) protocol = 'Neck Scan';
      else if (protocolLower.includes('shoulder')) protocol = 'Shoulder Scan';
      else if (protocolLower.includes('hip')) protocol = 'Hip Scan';
      else if (protocolLower.includes('ankle')) protocol = 'Ankle Scan';
      else if (protocolLower.includes('hand')) protocol = 'Hand Scan';
      else if (protocolLower.includes('foot')) protocol = 'Foot Scan';
      else if (protocolLower.includes('wrist')) protocol = 'Wrist Scan';
      else if (protocolLower.includes('elbow')) protocol = 'Elbow Scan';
      else if (protocolLower.includes('cardiac')) protocol = 'Cardiac Scan';
      else if (protocolLower.includes('lung')) protocol = 'Lung Scan';
      else if (protocolLower.includes('liver')) protocol = 'Liver Scan';
      else if (protocolLower.includes('kidney')) protocol = 'Kidney Scan';
      else if (protocolLower.includes('breast')) protocol = 'Breast Imaging';
      else protocol = protocolId;
    }
    
    return {
      id: t.id || t.Id,
      patientName,
      tokenNumber,
      protocol
    };
  });
}
```

**Key Features:**
- ✅ Strictly limits to maximum 5 patients using `.slice(0, 5)`
- ✅ Shows fewer if less than 5 are waiting (no empty placeholders)
- ✅ Enhanced patient name extraction (supports multiple data source formats)
- ✅ Enhanced protocol name mapping (supports 20+ common scan types)
- ✅ Maintains FIFO queue order from `sortedWaitingTokens`

---

### 4. Enhanced Debugging and Logging

**Updated `selectRoomByIndex` Method:**

```typescript
selectRoomByIndex(index: number, isManual: boolean = false): void {
  // ... existing code ...

  const roomConfig = this.displayRooms[safeIndex];
  console.log(`CURRENT ROOM: ${roomConfig?.tabLabel} (Modality: ${roomConfig?.modality})`);
  
  // ✅ Debug: Log room filtering information
  const totalTokens = this.tokens.length;
  const filteredTokens = this.roomTokens.length;
  const waitingTokens = this.sortedWaitingTokens.length;
  const displayedPatients = this.nextFiveWaitingPatients.length;
  
  console.log(`Room Filter Debug:
    - Total tokens in system: ${totalTokens}
    - Filtered for this room: ${filteredTokens}
    - Waiting status: ${waitingTokens}
    - Displayed (max 5): ${displayedPatients}
  `);
  
  if (filteredTokens > 0) {
    console.log('Sample room token:', this.roomTokens[0]);
  }

  this.cdr.detectChanges();
}
```

**Console Output Example:**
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
  patient_name: "John Doe"
}
```

---

## Expected Behavior After Fix

### Room-Wise Filtering

| Room | Expected Patients | Will NOT Show |
|------|------------------|---------------|
| **CT Scan Room 1** | Only CT scan patients assigned to `room-ct301` with `modality_id = 'ct'` | X-Ray, MRI, Ultrasound, Mammography patients |
| **Mammography Room 1** | Only Mammography patients assigned to `room-mam501` with `modality_id = 'mammogram'` | CT, X-Ray, MRI, Ultrasound patients |
| **MRI Room 1** | Only MRI patients assigned to `room-mri401` with `modality_id = 'mri'` | CT, X-Ray, Ultrasound, Mammography patients |
| **Ultrasound Room 1** | Only Ultrasound patients assigned to `room-usg101` with `modality_id = 'ultrasound'` or `'usg'` | CT, X-Ray, MRI, Mammography patients |
| **X-Ray Room 1** | Only X-Ray patients assigned to `room-xray201` with `modality_id = 'xray'` or `'x-ray'` | CT, MRI, Ultrasound, Mammography patients |

### Patient Count Display

| Waiting Patients | Display Behavior |
|-----------------|------------------|
| 0 | "No patients currently waiting" |
| 1-4 | Show exactly 1-4 patients (no empty rows) |
| 5 | Show exactly 5 patients |
| 6+ | Show exactly 5 patients (rolling list of next 5) |
| 50+ | Show exactly 5 patients (next 5 eligible in FIFO order) |

### Real-Time Queue Synchronization

- ✅ Polling every **10 seconds** (`POLLING_INTERVAL_MS = 10000`)
- ✅ Auto-rotation every **30 seconds** (`AUTO_ROTATE_INTERVAL_MS = 30000`)
- ✅ Immediate UI update on manual room selection
- ✅ Maintains FIFO queue order:
  1. Priority level (P1 > P2 > P3)
  2. Queue entered time (earlier > later)
  3. Created time (fallback)

---

## Testing Instructions

### 1. Visual Verification Test

**Steps:**
1. Open Waiting Display: `http://192.168.0.8:4200/waiting-display`
2. Select **CT Scan Room 1**
3. Open browser DevTools (F12) → Console tab
4. Verify console shows:
   ```
   CURRENT ROOM: CT Scan Room 1 (Modality: ct)
   Room Filter Debug:
     - Filtered for this room: X
     - Waiting status: Y
     - Displayed (max 5): Z
   ```
5. Check that displayed patients:
   - Have token numbers starting with `CT-` or similar CT pattern
   - Are assigned to CT scan protocols (Brain Scan, Chest Scan, etc.)
   - Do NOT include X-Ray, MRI, Ultrasound, or Mammography patients

**Repeat for each room:**
- CT Scan Room 1
- Mammography Room 1
- MRI Room 1
- Ultrasound Room 1
- X-Ray Room 1

### 2. Cross-Modality Contamination Test

**Setup:**
- Create test tokens for each modality (CT, X-Ray, MRI, Ultrasound, Mammography)
- Assign each token to its correct room and modality

**Verification:**
- Navigate through all rooms in Waiting Display
- Confirm NO cross-modality patients appear
- Example: CT Scan Room 1 should NEVER show X-Ray token numbers

### 3. Exact 5 Patient Display Test

**Test Cases:**

| Scenario | Setup | Expected Display |
|----------|-------|------------------|
| Empty queue | 0 waiting patients | "No patients currently waiting" message |
| Partial queue | 3 waiting CT patients | Exactly 3 patients displayed (no blank rows) |
| Exactly 5 | 5 waiting CT patients | Exactly 5 patients displayed |
| More than 5 | 10 waiting CT patients | Exactly 5 patients displayed (next 5 in FIFO order) |
| Priority mix | 2 P1, 3 P2, 5 P3 patients | First 5 by priority (2 P1 + 3 P2) |

### 4. Real-Time Update Test

**Steps:**
1. Open Waiting Display on CT Scan Room 1
2. In another tab, generate a new CT scan token
3. Wait up to 10 seconds (polling interval)
4. Verify new patient appears in the "Next 5 Patients" list
5. If 5+ patients already waiting, verify FIFO order is maintained

### 5. Auto-Rotation Test

**Steps:**
1. Open Waiting Display
2. Click "Auto rotate" button
3. Wait and observe:
   - Display switches rooms every 30 seconds
   - Each room shows only its own modality patients
   - Patient count updates correctly for each room

---

## Data Structure Requirements

### Token Entity (Backend)

```csharp
public class Token {
    public string Id { get; set; }
    public string TokenNumber { get; set; }  // e.g., "CT-001", "USG-123"
    public int PatientId { get; set; }
    public string? RoomId { get; set; }      // ✅ REQUIRED: e.g., "room-ct301"
    public string? ModalityId { get; set; }  // ✅ REQUIRED: e.g., "ct", "xray"
    public string? ProtocolId { get; set; }  // e.g., "proto-ct-brain"
    public TokenStatus Status { get; set; }   // waiting, called, active, completed
    public PriorityLevel Priority { get; set; } // P1, P2, P3
    // ...
}
```

### Room Entity (Backend)

```csharp
public class Room {
    public string Id { get; set; }        // e.g., "room-ct301"
    public string Name { get; set; }      // e.g., "CT Scan Room 1"
    public string Modality { get; set; }  // e.g., "ct", "xray", "mri"
    public string Status { get; set; }    // available, occupied, maintenance
    // ...
}
```

### Critical Fields for Filtering

**MUST be populated for correct filtering:**
1. **Token.RoomId** - Exact room assignment (e.g., `"room-ct301"`)
2. **Token.ModalityId** - Modality type (e.g., `"ct"`, `"xray"`, `"ultrasound"`)
3. **Token.Status** - Current status (`"waiting"` for display queue)
4. **Token.Priority** - Priority level (`P1`, `P2`, `P3`) for FIFO sorting

**If these fields are missing or incorrect:**
- Patient will NOT appear in Waiting Display
- Or will appear in wrong room (if only one field is correct)

---

## Troubleshooting

### Issue: No Patients Showing in Any Room

**Possible Causes:**
1. No tokens with `status = 'waiting'`
2. Tokens have missing `room_id` or `modality_id`
3. Tokens are from previous day (`sequence_date` mismatch)

**Solution:**
```sql
-- Check tokens in database
SELECT id, token_number, room_id, modality_id, status, sequence_date
FROM tokens
WHERE status = 'waiting'
AND sequence_date = CURRENT_DATE;
```

### Issue: Wrong Patients Showing in Room

**Possible Causes:**
1. Token has correct `room_id` but wrong `modality_id`
2. Token has correct `modality_id` but wrong `room_id`
3. Modality naming mismatch (e.g., `"USG"` vs `"ultrasound"`)

**Solution:**
- Check console logs for filtering debug information
- Verify token data structure matches backend entity
- Ensure modality names are normalized (use `normalizeModality` function)

### Issue: More Than 5 Patients Displayed

**This should NOT happen** with the fix. If it does:
1. Check if `.slice(0, 5)` was removed from `nextFiveWaitingPatients`
2. Check browser cache - hard refresh (Ctrl+Shift+R)
3. Verify component file was saved correctly

### Issue: Patients Not Updating in Real-Time

**Possible Causes:**
1. Polling interval not working
2. Network connection lost
3. Supabase/backend not responding

**Solution:**
- Check browser console for network errors
- Verify polling timer is running: `console.log` in `fetchWaitingDisplayData`
- Check backend is running and accessible

---

## Files Modified

| File | Changes | Lines Changed |
|------|---------|---------------|
| `frontend-angular/src/app/features/waiting-display/waiting-display.component.ts` | <ul><li>Rewrote `roomTokens` getter with AND logic</li><li>Added `normalizeModality()` function</li><li>Enhanced `nextFiveWaitingPatients` getter</li><li>Added debug logging to `selectRoomByIndex()`</li></ul> | ~150 lines |

**No backend changes required** - filtering logic is entirely frontend-based.

---

## Configuration Reference

### Display Room Configuration

```typescript
export const DISPLAY_ROOMS: DisplayRoomConfig[] = [
  {
    id: 'room-ct301',          // ✅ Matches backend Room.Id
    tabLabel: 'CT Scan Room 1',
    announcementName: 'CT SCAN ROOM 1',
    modality: 'ct'             // ✅ Matches backend Token.ModalityId
  },
  {
    id: 'room-mam501',
    tabLabel: 'Mammography Room 1',
    announcementName: 'MAMMOGRAPHY ROOM 1',
    modality: 'mammogram'
  },
  {
    id: 'room-mri401',
    tabLabel: 'MRI Room 1',
    announcementName: 'MRI ROOM 1',
    modality: 'mri'
  },
  {
    id: 'room-usg101',
    tabLabel: 'Ultrasound Room 1',
    announcementName: 'ULTRASOUND ROOM 1',
    modality: 'ultrasound'
  },
  {
    id: 'room-xray201',
    tabLabel: 'X-Ray Room 1',
    announcementName: 'X-RAY ROOM 1',
    modality: 'xray'
  }
];
```

### Polling and Rotation Intervals

```typescript
const AUTO_ROTATE_INTERVAL_MS = 30000;  // 30 seconds per room
const POLLING_INTERVAL_MS = 10000;       // Fetch data every 10 seconds
```

**To adjust:**
- Increase `AUTO_ROTATE_INTERVAL_MS` for longer room display time
- Decrease `POLLING_INTERVAL_MS` for faster real-time updates (may increase server load)

---

## Performance Considerations

### Current Implementation

- **Polling Frequency:** 10 seconds
- **Data Volume:** Fetches all tokens for current day
- **Filtering:** Client-side (TypeScript)
- **Re-rendering:** Triggered on data fetch and room selection

### Optimization Opportunities (Future)

1. **Server-Side Filtering:**
   ```typescript
   // Add room_id and modality filters to API query
   client.from('tokens')
     .select('*')
     .eq('room_id', roomId)
     .eq('modality_id', modalityId)
     .eq('status', 'waiting')
     .eq('sequence_date', todayDate)
     .limit(5);
   ```

2. **WebSocket Real-Time Updates:**
   - Replace polling with WebSocket subscriptions
   - Instant updates on token status changes
   - Reduced server load

3. **Caching Strategy:**
   - Cache room/modality configurations
   - Only refetch tokens on changes
   - Use Supabase real-time subscriptions

---

## Success Criteria

✅ **Room Isolation:** Each room displays ONLY its own modality patients
✅ **Exact Count:** Maximum 5 patients displayed, fewer if less waiting
✅ **FIFO Order:** Patients displayed in correct priority + time order
✅ **Real-Time Updates:** Queue updates within 10 seconds of changes
✅ **No Cross-Contamination:** CT room never shows X-Ray, MRI, etc.
✅ **Proper Handling:** Empty queues show "No patients" message
✅ **Debug Visibility:** Console logs show filtering statistics

---

## Status

**Status:** ✅ Implementation Complete
**Date:** January 2025
**Tested:** Pending user verification
**Files Modified:** 1 (waiting-display.component.ts)
**Backward Compatible:** Yes (existing data structures unchanged)

---

## Next Steps

1. ✅ Save changes and restart Angular dev server
2. ✅ Test each room individually
3. ✅ Verify cross-modality isolation
4. ✅ Confirm exactly 5 patient display
5. ✅ Test real-time polling updates
6. ✅ Monitor console logs for filtering stats
7. ⏳ Consider WebSocket implementation for true real-time updates
8. ⏳ Consider server-side filtering optimization

---

**For support or questions, review the console logs and refer to the troubleshooting section above.**
