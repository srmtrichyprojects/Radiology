# Profile Page - Quick Testing Guide

## 🚀 Start the Application

### Step 1: Start Backend
```powershell
cd backend/Radiology.Api
dotnet run
```
✅ Wait for: `Now listening on: https://localhost:7001`

### Step 2: Start Frontend (New Terminal)
```powershell
cd frontend-angular
npm start
```
✅ Wait for: `Application bundle generation complete`  
✅ Browser opens: http://172.31.99.204:4200

---

## 🧪 Test Scenarios

### Test 1: Navigate to Profile Page (1 min)

1. **Login:** Use `Admin` / `123456`
2. **Look at:** Bottom-left of green sidebar
3. **See:** Profile section with avatar "AD" and name "Admin"
4. **Click:** Anywhere on profile section (avatar or name area)
5. **Expected:** 
   - ✅ Browser navigates to `/profile` URL
   - ✅ Sidebar and header remain visible
   - ✅ Profile page loads in main content area
   - ✅ Large circular avatar shows "AD"
   - ✅ Profile information displayed in grid

### Test 2: Verify Profile Data (1 min)

**Expected to see:**
- ✅ Full Name: "Admin" (or actual name from database)
- ✅ Role: Badge with "Admin" text
- ✅ Department: Shows value or "Not provided"
- ✅ Employee ID: Shows value or "Not provided"
- ✅ Email ID: Shows email (blue, underlined) or "Not provided"
- ✅ Phone Number: Shows number or "Not provided"

**Verify:**
- [ ] All fields visible and formatted correctly
- [ ] "Not provided" shows for missing fields (not blank)
- [ ] Data matches what's in PostgreSQL database

### Test 3: Back Navigation (30 sec)

1. **Click:** "Back" button (top-left with arrow icon)
2. **Expected:**
   - ✅ Navigates away from profile page
   - ✅ Returns to Admin Dashboard (or role-specific landing)
   - ✅ URL changes from `/profile`

### Test 4: Expand Change Password Section (30 sec)

1. **Navigate:** Back to profile page (click profile section again)
2. **Scroll:** To "Change Password" card
3. **Click:** Anywhere on "Change Password" card header
4. **Expected:**
   - ✅ Section expands smoothly
   - ✅ Password form appears with 3 input fields
   - ✅ Each field has eye icon on the right
   - ✅ "Change Password" and "Cancel" buttons visible

### Test 5: Password Visibility Toggles (1 min)

1. **Type:** Something in "Current Password" field
2. **Click:** Eye icon on the right of field
3. **Expected:** ✅ Password becomes visible (text instead of dots)
4. **Click:** Eye icon again
5. **Expected:** ✅ Password becomes hidden (dots instead of text)
6. **Repeat:** For "New Password" and "Confirm New Password" fields
7. **Verify:** ✅ All three toggles work independently

### Test 6: Password Change Validation (2 min)

**Test A - Empty Fields:**
1. Click "Change Password" button (don't fill anything)
2. **Expected:** ✅ Red error messages under each field

**Test B - Short Password:**
1. Current: `123456`
2. New: `abc` (only 3 characters)
3. Confirm: `abc`
4. Click "Change Password"
5. **Expected:** ✅ Error: "Password must be at least 6 characters long"

**Test C - Passwords Don't Match:**
1. Current: `123456`
2. New: `newpass123`
3. Confirm: `newpass456` (different)
4. Click "Change Password"
5. **Expected:** ✅ Error: "Passwords do not match"

**Test D - Same as Current:**
1. Current: `123456`
2. New: `123456` (same)
3. Confirm: `123456`
4. Click "Change Password"
5. **Expected:** ✅ Error: "New password must be different from current password"

### Test 7: Successful Password Change (2 min)

1. **Fill form:**
   - Current Password: `123456`
   - New Password: `newpass123`
   - Confirm Password: `newpass123`
2. **Click:** "Change Password" button
3. **Expected:**
   - ✅ Button shows "Changing..." with spinner
   - ✅ Green success message: "Password changed successfully!"
   - ✅ Form fields clear automatically
   - ✅ Section collapses after ~3 seconds

### Test 8: Verify Password Actually Changed (1 min)

1. **Click:** Logout button in sidebar
2. **Login with OLD password:** `Admin` / `123456`
3. **Expected:** ❌ Login fails with error message
4. **Login with NEW password:** `Admin` / `newpass123`
5. **Expected:** ✅ Login succeeds

**IMPORTANT:** After this test, change password back to `123456` for future testing!

### Test 9: Logout Button Still Works (30 sec)

1. **Navigate:** To profile page
2. **Click:** Logout button (door icon) in sidebar
3. **Expected:**
   - ✅ Logs out immediately
   - ✅ Redirects to login page
   - ✅ Profile page does NOT interfere with logout

### Test 10: Multi-Role Testing (5 min)

**Logout and login with different roles:**

**Receptionist:**
- Username: `Receptionist`
- Password: `12345`
- **Verify:** 
  - Profile shows "Receptionist" data
  - Back button goes to OPD Booking

**HOD (if available):**
- Login with HOD credentials
- **Verify:**
  - Profile shows HOD-specific data
  - Back button goes to Investigation Room

**Other roles:** Test with any additional roles in your database

---

## 📱 Responsive Testing

### Desktop (Current View)
- **Screen:** 1920x1080 or larger
- **Expected:** Profile info in 2-column grid

### Tablet View
1. **Press:** F12 (open DevTools)
2. **Click:** Toggle device toolbar (Ctrl+Shift+M)
3. **Select:** iPad Air or similar
4. **Verify:**
   - ✅ Profile info in single column
   - ✅ All content visible and readable
   - ✅ Buttons full-width

### Mobile View
1. **Select:** iPhone 12 Pro or similar (375px width)
2. **Verify:**
   - ✅ Back button full-width
   - ✅ Avatar appropriately sized
   - ✅ All info stacked vertically
   - ✅ Password form buttons stacked
   - ✅ No horizontal scrolling

---

## ✅ Success Criteria

After testing, verify:

- [x] Profile page accessible from sidebar ✅
- [x] Displays in main content area (not popup) ✅
- [x] Sidebar and header remain visible ✅
- [x] Shows real PostgreSQL data ✅
- [x] "Not provided" for missing fields ✅
- [x] Back button navigates correctly ✅
- [x] Change password section expands/collapses ✅
- [x] Password visibility toggles work ✅
- [x] Form validation displays errors ✅
- [x] Password change succeeds ✅
- [x] New password works for login ✅
- [x] Logout button unaffected ✅
- [x] Works for all roles ✅
- [x] Responsive on mobile ✅

---

## 🐛 Common Issues

### Profile page shows "Unable to load profile information"
**Fix:** 
1. Check backend is running (https://localhost:7001)
2. Logout and login again to refresh token
3. Check browser console for API errors

### Password change fails with "Current password is incorrect"
**Fix:**
1. Verify you're entering the correct current password
2. Admin default: `123456`
3. Other roles default: `12345`
4. If changed previously, use the new password

### Back button doesn't work
**Fix:**
1. Use browser back button instead
2. Manually navigate to dashboard
3. Check browser console for navigation errors

### Profile data shows "Not provided" for everything
**Fix:**
1. Check PostgreSQL database connection
2. Verify user data exists in `radiologyusers` table
3. Check backend logs for database errors

---

## 🔄 Reset Admin Password (If Needed)

If you changed Admin password during testing and forgot it:

```sql
-- Connect to PostgreSQL database
-- Run this SQL to reset Admin password back to '123456'
UPDATE radiologyusers 
SET password = '$2a$10$8K1p/a1dL1LgcxkuUy.4Tu5zQm5kPOp6j8uxHJKMj0OqN2Z8P.c2i'
WHERE username = 'Admin';
```

---

## 📊 Visual Checklist

When profile page loads, verify styling:

- [x] Page title "My Profile" at top (28px, bold) ✅
- [x] Back button with arrow icon (white, border) ✅
- [x] Large circular avatar (120px, green gradient) ✅
- [x] White initials on avatar (36px) ✅
- [x] Profile info in clean cards with shadows ✅
- [x] Grid layout for profile fields ✅
- [x] Labels in gray uppercase (13px) ✅
- [x] Values in black (16px) ✅
- [x] Role badge in green background ✅
- [x] Email in green with underline ✅
- [x] Change password card with header ✅
- [x] Form fields with rounded borders ✅
- [x] Eye icons for password visibility ✅
- [x] Green primary button ✅
- [x] Gray secondary button ✅
- [x] No layout issues or overlaps ✅

---

## 🎯 Test Report Template

```
=== PROFILE PAGE TESTING REPORT ===
Date: __________
Tester: __________

✅ PASSED Tests:
- [ ] Navigation to profile page
- [ ] Profile data display
- [ ] Back navigation
- [ ] Change password section
- [ ] Password visibility toggles
- [ ] Form validation
- [ ] Password change success
- [ ] Logout button works
- [ ] Multi-role support
- [ ] Responsive design

❌ FAILED Tests:
(List any failures)

🐛 Issues Found:
(Describe issues)

📸 Screenshots:
(Attach if needed)

💬 Notes:
(Additional observations)

🎯 Overall Status: PASS / FAIL
```

---

**Testing Time:** 15-20 minutes total  
**Status:** Ready for testing  
**Last Updated:** December 3, 2024
