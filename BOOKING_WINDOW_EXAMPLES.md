# Railway-Style Booking Window Examples

## Understanding the Difference

### ❌ OLD IMPLEMENTATION (Restricted Intervals)
**Problem:** Patients could ONLY book within specific time windows

```
P1 Example: Appointment on March 20, 2:00 PM
├─ March 19, 1:00 PM ❌ TOO EARLY (more than 12 hours before)
├─ March 20, 4:00 AM ✅ ALLOWED (within 8-12 hour window)
├─ March 20, 6:00 AM ✅ ALLOWED (within 8-12 hour window)
├─ March 20, 8:00 AM ❌ TOO LATE (less than 8 hours before)
└─ March 20, 1:00 PM ❌ TOO LATE (less than 8 hours before)
```

**Result:** Only a 4-hour window to book!

---

### ✅ NEW IMPLEMENTATION (Railway-Style)
**Solution:** Booking OPENS at a specific time, then stays open until appointment

```
P1 Example: Appointment on March 20, 2:00 PM
├─ March 19, 1:00 PM ❌ BOOKING NOT OPEN YET (more than 10 hours before)
├─ March 20, 4:00 AM ✅ BOOKING OPENS HERE (10 hours before)
├─ March 20, 6:00 AM ✅ ALLOWED (window is open)
├─ March 20, 8:00 AM ✅ ALLOWED (window is open)
├─ March 20, 1:00 PM ✅ ALLOWED (window is open)
└─ March 20, 2:00 PM ❌ APPOINTMENT TIME PASSED
```

**Result:** 10-hour booking window after opening!

---

## Real-World Examples

### Example 1: P1 Emergency

**Scenario:** Patient needs emergency X-Ray on **December 15, 2026 at 3:00 PM**

```
Timeline:
Dec 14, 2026, 11:00 PM  ❌ Booking not open yet
                        └─ Error: "P1 booking opens 10 hours before appointment. Please wait."

Dec 15, 2026, 5:00 AM   ✅ BOOKING OPENS (10 hours before 3 PM)
Dec 15, 2026, 8:00 AM   ✅ Can still book (5 hours remaining)
Dec 15, 2026, 2:00 PM   ✅ Can still book (1 hour remaining)
Dec 15, 2026, 2:50 PM   ✅ Can still book (10 minutes remaining)
Dec 15, 2026, 3:00 PM   ❌ Appointment time - too late
```

**Key Point:** Once booking opens at 5 AM, patient can book ANY TIME until 3 PM.

---

### Example 2: P2 Urgent

**Scenario:** Patient needs urgent CT Scan on **January 10, 2027**

```
Timeline:
Jan 7, 2027   ❌ Booking not open yet (3 days before)
              └─ Error: "P2 booking opens 48 hours before appointment. Please wait."

Jan 8, 2027   ✅ BOOKING OPENS (exactly 48 hours before)
Jan 9, 2027   ✅ Can still book (1 day remaining)
Jan 10, 2027  ✅ Can still book (same day until appointment time)
```

**Key Point:** Once booking opens on Jan 8, patient can book on Jan 8, 9, or 10.

---

### Example 3: P3 Routine Care

**Scenario:** Patient needs routine MRI on **June 15, 2027**

```
Timeline:
Feb 1, 2027   ❌ Booking not open yet (134 days before - beyond 90-day window)
              └─ Error: "P3 booking opens 3 months before appointment. Please wait."

Mar 17, 2027  ✅ BOOKING OPENS (90 days before June 15)
Apr 1, 2027   ✅ Can still book (75 days remaining)
May 1, 2027   ✅ Can still book (45 days remaining)
Jun 1, 2027   ✅ Can still book (14 days remaining)
Jun 14, 2027  ✅ Can still book (1 day remaining)
Jun 15, 2027  ✅ Can still book (same day until appointment time)
```

**Key Point:** Once booking opens on Mar 17, patient can book ANY DAY from Mar 17 to Jun 15.

---

### Example 4: Priority Change

**Scenario:** Patient books with P3, then hospital changes priority to P2

```
Current Date: December 3, 2026
Desired Appointment: February 15, 2027 (74 days away)

Step 1: Select Priority P3
├─ Check: 74 days away, P3 opens at 90 days
├─ Result: ✅ ALLOWED (within P3 booking window)
└─ Message: "Routine Care: Booking opens 3 months before appointment"

Step 2: Change Priority to P2 (hospital decides it's more urgent)
├─ Check: 74 days away, P2 opens at 48 hours (2 days)
├─ Result: ❌ REJECTED (beyond P2 booking window)
└─ Error: "P2 booking opens 48 hours before appointment. Please wait."

Step 3: Patient must select a date within 48 hours
├─ Change date to: December 5, 2026 (2 days away)
├─ Check: 2 days away, P2 opens at 48 hours
├─ Result: ✅ ALLOWED (within P2 booking window)
└─ Success: Booking accepted
```

**Key Point:** Priority change triggers immediate revalidation of appointment date.

---

## Machine Lock Integration

### Example 5: Machine Lock Scenario

**Setup:**
- HOD locks X-Ray machine for **December 16, 2026** (maintenance)
- Lock status: **approved**

**Test Results:**

```
Booking Attempt 1:
├─ Priority: P2
├─ Modality: X-Ray
├─ Date: December 16, 2026
├─ Priority Check: ✅ PASS (within 48-hour window)
├─ Machine Check: ❌ FAIL (X-Ray locked)
└─ Error: "The X-Ray machine is not available on 2026-12-16. Please select another date."

Booking Attempt 2:
├─ Priority: P2
├─ Modality: CT Scan (changed from X-Ray)
├─ Date: December 16, 2026
├─ Priority Check: ✅ PASS (within 48-hour window)
├─ Machine Check: ✅ PASS (CT not locked)
└─ Success: ✅ BOOKING ALLOWED

Booking Attempt 3:
├─ Priority: P2
├─ Modality: X-Ray (back to X-Ray)
├─ Date: December 17, 2026 (changed from 16th)
├─ Priority Check: ✅ PASS (within 48-hour window)
├─ Machine Check: ✅ PASS (X-Ray available on 17th)
└─ Success: ✅ BOOKING ALLOWED
```

**Key Point:** Machine locks are modality-specific and date-specific.

---

## Validation Logic Flow

### Frontend Validation Sequence

```
User Action: Select Appointment Date
│
├─ Step 1: Check if date is empty
│   ├─ If empty: ❌ Show "Please select an appointment date."
│   └─ If filled: Continue to Step 2
│
├─ Step 2: Check if date is in the past
│   ├─ If past: ❌ Show "Cannot book appointments in the past"
│   └─ If future: Continue to Step 3
│
├─ Step 3: Check priority-based booking window
│   ├─ P1: Date must be ≤ 10 hours away
│   ├─ P2: Date must be ≤ 48 hours away
│   ├─ P3/P4: Date must be ≤ 90 days away
│   ├─ If too far: ❌ Show "{Priority} booking opens {time} before appointment. Please wait."
│   └─ If within window: Continue to Step 4
│
└─ Step 4: Check machine availability (if modality selected)
    ├─ Query locked dates for selected modality
    ├─ If date is locked: ❌ Show "The {modality} machine is not available on {date}."
    └─ If available: ✅ VALIDATION PASSED
```

### Backend Validation Sequence

```
API Request: Generate Token
│
├─ Step 1: Check if ScheduledDate is provided
│   ├─ If empty: ❌ Return "Appointment date is required."
│   └─ If provided: Continue to Step 2
│
├─ Step 2: Validate date format
│   ├─ If invalid: ❌ Return "Invalid appointment date format."
│   └─ If valid: Continue to Step 3
│
├─ Step 3: Check if date is in the past
│   ├─ If past: ❌ Return "Cannot book appointments in the past."
│   └─ If future: Continue to Step 4
│
├─ Step 4: Validate priority-based booking window
│   ├─ P1: Hours away must be ≤ 10
│   ├─ P2: Hours away must be ≤ 48
│   ├─ P3/P4: Days away must be ≤ 90
│   ├─ If too far: ❌ Return "{Priority} booking opens {time} before appointment. Please wait."
│   └─ If within window: Continue to Step 5
│
├─ Step 5: Query machine lock status
│   ├─ Find machine for selected modality
│   ├─ Query MachineLockRequest table for approved locks
│   ├─ If locked: ❌ Return "The {machine} is not available on {date}."
│   └─ If available: Continue to Step 6
│
└─ Step 6: Generate Token
    └─ ✅ Create token, save to database, return success
```

---

## Testing Quick Reference

### Quick Test Matrix

| Priority | Appointment | Hours/Days Away | Expected | Error Message |
|----------|-------------|-----------------|----------|---------------|
| P1 | 2 hours | 2 hours | ✅ ACCEPT | - |
| P1 | 10 hours | 10 hours | ✅ ACCEPT | - |
| P1 | 1 day | 24 hours | ❌ REJECT | "P1 booking opens 10 hours before..." |
| P2 | 1 day | 24 hours | ✅ ACCEPT | - |
| P2 | 2 days | 48 hours | ✅ ACCEPT | - |
| P2 | 1 week | 168 hours | ❌ REJECT | "P2 booking opens 48 hours before..." |
| P3 | 1 month | 30 days | ✅ ACCEPT | - |
| P3 | 3 months | 90 days | ✅ ACCEPT | - |
| P3 | 4 months | 120 days | ❌ REJECT | "P3 booking opens 3 months before..." |
| P4 | 2 months | 60 days | ✅ ACCEPT | - |
| P4 | 3 months | 90 days | ✅ ACCEPT | - |
| P4 | 6 months | 180 days | ❌ REJECT | "P4 booking opens 3 months before..." |

### Edge Cases to Test

1. **Exact Boundary Times:**
   - P1: Exactly 10 hours → ✅ Should ACCEPT
   - P2: Exactly 48 hours → ✅ Should ACCEPT
   - P3/P4: Exactly 90 days → ✅ Should ACCEPT

2. **Just Beyond Boundary:**
   - P1: 10.1 hours → ❌ Should REJECT
   - P2: 48.1 hours → ❌ Should REJECT
   - P3/P4: 91 days → ❌ Should REJECT

3. **Past Appointments:**
   - Any priority with past date → ❌ Should REJECT

4. **Empty Date:**
   - Any priority with no date → ❌ Should REJECT

5. **Priority Change:**
   - Valid date for P3 → Change to P2 → Should revalidate

6. **Modality Change:**
   - X-Ray on locked date → Change to CT → Should revalidate

---

**Visual Guide Created By:** Kiro AI Development Environment  
**Date:** December 3, 2026  
**Purpose:** Explain railway-style booking logic with real examples
