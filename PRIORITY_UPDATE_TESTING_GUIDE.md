# Priority Update - Testing Guide

## Overview
This guide provides step-by-step instructions to test the Priority Update fix in the Receptionist Dashboard → Queue Control page.

---

## Prerequisites

1. **Backend API Running**
   ```bash
   cd backend/Radiology.Api
   dotnet run
   ```
   Verify: API should be accessible at `http://localhost:5001/api` (or configured port)

2. **Frontend Running**
   ```bash
   cd frontend-angular
   npm start
   ```
   Verify: Application accessible at `http://localhost:4200`

3. **Database Access**
   - PostgreSQL connection string configured in `backend/Radiology.Api/appsettings.json`
   - Database contains test tokens with various priorities

---

## Test Cases

### Test Case 1: Update Priority from P3 to P1 (Emergency)

**Steps:**
1. Navigate to Receptionist Dashboard → Queue Control
2. Find a patient with priority P3 (green "P3 — Routine" badge)
3. Click the pencil (edit) icon in the Priority column
4. In the "Update Priority" modal:
   - Current priority should show P3
   - Select **P1 - Emergency / Life-Threatening** (red card)
   - Enter reason: `"Critical condition requires immediate imaging"`
   - Click **Save Priority** button

**Expected Results:**
- ✅ Success toast appears: "Priority for [Patient Name] updated to P1 successfully."
- ✅ Modal closes automatically
- ✅ Patient row in table updates to show red P1 badge
- ✅ Row background changes to emergency highlight (light pink)
- ✅ Browser Network tab shows:
  - Request: `POST /api/queue/set-priority`
  - Status: `200 OK`
  - Response body contains `"success": true`

**Database Verification:**
```sql
-- Check token priority updated
SELECT id, token_number, patient_name, priority, updated_at
FROM tokens
WHERE token_number = 'T-XXX';  -- Replace with actual token number

-- Check audit log created
SELECT "FromPriority", "ToPriority", "Reason", "ChangedBy", "ChangedAt"
FROM "PriorityChanges"
WHERE "TokenId" = 'TK-XXX'  -- Replace with actual token ID
ORDER BY "ChangedAt" DESC
LIMIT 1;
```

**Expected Database State:**
- `tokens.priority` = `'P1'`
- `tokens.updated_at` = current timestamp
- New row in `PriorityChanges`:
  - FromPriority = 'P3'
  - ToPriority = 'P1'
  - Reason = entered text
  - ChangedBy = current user or 'Staff'

---

### Test Case 2: Update Priority from P3 to P2 (Clinical)

**Steps:**
1. Find a different patient with priority P3
2. Open priority modal
3. Select **P2 - Clinical Priority** (orange card)
4. Enter reason: `"Physician requested expedited scan due to clinical symptoms"`
5. Click Save Priority

**Expected Results:**
- ✅ Success toast with patient name
- ✅ Modal closes
- ✅ Orange P2 badge displayed
- ✅ Network response 200 OK
- ✅ Database updated correctly

---

### Test Case 3: Downgrade Priority from P1 to P3

**Steps:**
1. Find a patient with priority P1 (emergency)
2. Open priority modal
3. Select **P3 - Routine Care** (green card)
4. Enter reason: `"Patient condition stabilized, downgrade to routine care"`
5. Click Save Priority

**Expected Results:**
- ✅ Success toast appears
- ✅ Green P3 badge displayed
- ✅ Emergency row highlight removed
- ✅ Audit trail shows P1 → P3 change

---

### Test Case 4: Validation - Empty Reason

**Steps:**
1. Open priority modal
2. Select a different priority (e.g., P2)
3. Leave the "Reason for Change" field empty
4. Try to click Save Priority

**Expected Results:**
- ✅ Save Priority button is **disabled** (grayed out)
- ✅ Tooltip shows: "Enter a reason to save"
- ✅ No API request sent

---

### Test Case 5: Validation - Whitespace Only Reason

**Steps:**
1. Open priority modal
2. Select a different priority
3. Enter only spaces in reason field: `"     "`
4. Try to click Save Priority

**Expected Results:**
- ✅ Save Priority button remains **disabled**
- ✅ Reason is trimmed, treated as empty

---

### Test Case 6: Validation - Same Priority Selected

**Steps:**
1. Open priority modal for a P2 patient
2. Select P2 again (same as current)
3. Enter a valid reason

**Expected Results:**
- ✅ Save Priority button is **disabled**
- ✅ Tooltip shows: "Select a different priority to save"
- ✅ No API request sent

---

### Test Case 7: Error Handling - Backend Offline

**Steps:**
1. Stop the backend API server
2. Open priority modal
3. Select new priority and enter reason
4. Click Save Priority

**Expected Results:**
- ✅ Error toast appears: "Failed to update priority. Please try again."
- ✅ Modal remains **open** (does not close)
- ✅ Selected priority and reason are **preserved** in form
- ✅ User can retry or cancel

---

### Test Case 8: Page Refresh Persistence

**Steps:**
1. Update a patient's priority from P3 to P1
2. Wait for success toast
3. Refresh the browser page (F5)
4. Check the same patient's priority

**Expected Results:**
- ✅ Priority remains P1 after refresh
- ✅ Changes persisted to database
- ✅ No revert to old priority

---

### Test Case 9: Multiple Updates for Same Patient

**Steps:**
1. Update patient from P3 to P2 with reason
2. Wait for success, modal closes
3. Open priority modal again for same patient
4. Update from P2 to P1 with different reason
5. Save successfully

**Expected Results:**
- ✅ Both updates succeed
- ✅ Database shows 2 entries in PriorityChanges table
- ✅ Current priority is P1
- ✅ Audit log shows complete history:
  ```
  Entry 1: P3 → P2 (timestamp 1)
  Entry 2: P2 → P1 (timestamp 2)
  ```

---

### Test Case 10: Queue Re-ordering After Priority Change

**Steps:**
1. Find a patient in the middle of the queue with P3
2. Update priority to P1 (Emergency)
3. Observe queue order after modal closes

**Expected Results:**
- ✅ Patient with P1 moves to top of queue (within same room)
- ✅ Emergency patients appear first
- ✅ Queue ordering respects priority hierarchy: P1 > P2 > P3 > P4

---

## Browser Network Tab Inspection

### Successful Request Example

**Request:**
```http
POST http://localhost:5001/api/queue/set-priority HTTP/1.1
Content-Type: application/json
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

{
  "tokenId": "TK001",
  "priority": "P1",
  "reason": "Critical condition requires immediate imaging"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Priority updated successfully",
  "data": [
    {
      "id": "TK001",
      "tokenNumber": "T-001",
      "patientName": "John Doe",
      "patientUhid": "UH12345",
      "doctorId": "DOC001",
      "doctorName": "Dr. Smith",
      "priority": "P1",
      "status": "waiting",
      "roomId": "room-xray201",
      ...
    },
    // ... other tokens
  ]
}
```

### Failed Request Example (Validation Error)

**Response (400 Bad Request):**
```json
{
  "success": false,
  "message": "Token not found",
  "data": null
}
```

---

## Console Inspection

### Expected Console Logs (Success)

```
[Queue Control] Saving priority change:
  Token ID: TK001
  Old Priority: P3
  New Priority: P1
  Reason: Critical condition requires immediate imaging

[Queue Control] Priority update successful
[Queue Control] Fetching updated queue data...
```

### Expected Console Logs (Error)

```
[Queue Control] Error updating priority: Failed to update priority in database.
[Error] Network request failed: POST http://localhost:5001/api/queue/set-priority
```

---

## Post-Testing Verification

### 1. Database Consistency Check

Run this query to verify no inconsistencies:

```sql
-- Should return 0 rows if data is consistent
SELECT 
    pc."TokenId",
    t.token_number,
    t.priority AS current_priority,
    pc."ToPriority" AS last_audit_priority,
    pc."ChangedAt"
FROM "PriorityChanges" pc
LEFT JOIN tokens t ON t.id = pc."TokenId"
WHERE pc."ChangedAt" = (
    SELECT MAX("ChangedAt") 
    FROM "PriorityChanges" 
    WHERE "TokenId" = pc."TokenId"
)
AND t.priority::text != pc."ToPriority"
ORDER BY pc."ChangedAt" DESC;
```

**Expected Result:** 0 rows (all tokens match their latest audit entry)

### 2. Audit Trail Completeness

```sql
-- Count tokens that were updated but have no audit log
SELECT COUNT(*) FROM tokens t
WHERE t.updated_at > NOW() - INTERVAL '1 hour'
AND NOT EXISTS (
    SELECT 1 FROM "PriorityChanges" pc
    WHERE pc."TokenId" = t.id
    AND pc."ChangedAt" > NOW() - INTERVAL '1 hour'
);
```

**Expected Result:** 0 (every priority change has an audit entry)

### 3. Priority Distribution

```sql
SELECT 
    priority,
    COUNT(*) as count,
    ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 1) as percentage
FROM tokens
WHERE status IN ('waiting', 'called', 'active')
GROUP BY priority
ORDER BY priority;
```

**Example Output:**
```
priority | count | percentage
---------|-------|----------
P1       |   3   |   5.0
P2       |  12   |  20.0
P3       |  40   |  66.7
P4       |   5   |   8.3
```

---

## Troubleshooting

### Issue: Save button always disabled

**Check:**
1. Priority selected is different from current priority
2. Reason field has non-whitespace text
3. Browser console for JavaScript errors

### Issue: Network error "Failed to fetch"

**Check:**
1. Backend API is running: `curl http://localhost:5001/api/health`
2. CORS configuration allows frontend origin
3. API URL in `frontend-angular/src/environments/environment.ts`

### Issue: 401 Unauthorized response

**Check:**
1. User is logged in
2. Auth token exists in localStorage: `localStorage.getItem('authToken')`
3. Controller has `[AllowAnonymous]` attribute

### Issue: Priority updates but audit log empty

**Check:**
1. `PriorityChanges` table exists in database
2. EF Core migration applied: `dotnet ef migrations list`
3. Backend logs for database errors

### Issue: Supabase sync errors in console

**Note:** This is non-critical. Backend PostgreSQL is authoritative. Supabase sync failures are logged but don't block the operation.

---

## Regression Testing

After priority update testing, verify these features still work:

- ✅ Patient selection (checkboxes)
- ✅ Bulk transfer to different room
- ✅ Queue filtering by room, status, priority
- ✅ Patient search
- ✅ Table sorting (Patient, Doctor, Room, Wait, Status)
- ✅ Other modals (Transfer Patient)
- ✅ Toast notifications
- ✅ Queue auto-refresh

---

## Sign-Off Checklist

- [ ] All 10 test cases passed
- [ ] Database verification queries confirm persistence
- [ ] Browser Network tab shows 200 OK responses
- [ ] Audit log contains all priority changes
- [ ] No console errors during normal operation
- [ ] Error handling works (backend offline test)
- [ ] Validation prevents invalid submissions
- [ ] Page refresh preserves changes
- [ ] Queue re-ordering works correctly
- [ ] Regression tests passed

---

## Notes

- Priority values in database are stored as enum strings: 'P1', 'P2', 'P3', 'P4'
- Audit table uses mixed case column names: "FromPriority", "ToPriority", etc.
- Changed_by field defaults to "Staff" if no authenticated user
- Supabase sync is optional and non-blocking
- Backend API is the single source of truth

---

## Support

If issues persist:
1. Check backend logs: `dotnet run --verbosity detailed`
2. Check database connection: `SELECT 1 FROM tokens LIMIT 1;`
3. Verify API endpoint: `curl -X POST http://localhost:5001/api/queue/set-priority -H "Content-Type: application/json" -d '{"tokenId":"TK001","priority":"P2","reason":"test"}'`
4. Review browser console and Network tab for detailed error messages
