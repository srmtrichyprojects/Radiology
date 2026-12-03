# Quick Start - User Profile Testing Guide

## 🚀 Start the Application (5 minutes)

### Step 1: Start Backend
```powershell
cd c:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\backend\Radiology.Api
dotnet run
```
✅ Wait for: `Now listening on: https://localhost:7001`

### Step 2: Start Frontend (New Terminal)
```powershell
cd c:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\frontend-angular
npm start
```
✅ Wait for: `Application bundle generation complete`
✅ Browser opens: http://172.31.99.204:4200

---

## 🧪 Quick Test Scenarios (10 minutes)

### Test 1: Basic Profile View (2 min)
1. **Login:** Use `Admin` / `123456`
2. **Look at:** Bottom of green sidebar
3. **See:** Profile section with avatar and name
4. **Click:** Anywhere on profile section (avatar or name)
5. **Expected:** ✅ Profile popup slides in from right
6. **Verify:** 
   - Full Name displayed
   - Role displayed
   - Department displayed (or "Not provided")
   - Phone displayed (or "Not provided")
   - Email displayed (or "Not provided")

### Test 2: Close Profile Popup (1 min)
**Method A - Click Outside:**
1. Click anywhere on the dark overlay
2. **Expected:** ✅ Popup closes

**Method B - ESC Key:**
1. Open profile popup again
2. Press ESC key
3. **Expected:** ✅ Popup closes

**Method C - Close Button:**
1. Open profile popup again
2. Click × button in top right
3. **Expected:** ✅ Popup closes

### Test 3: Logout Button Independence (1 min)
1. **Click:** Logout button (🚪 icon) directly
2. **Expected:** 
   - ✅ You are logged out immediately
   - ❌ Profile popup does NOT open
   - ✅ Redirected to login page

### Test 4: Change Password - Success (3 min)
1. Login again: `Admin` / `123456`
2. Open profile popup
3. Click **"Change Password"** button
4. **Fill form:**
   - Current Password: `123456`
   - New Password: `newpass123`
   - Confirm Password: `newpass123`
5. Click **"Change Password"** button in modal
6. **Expected:**
   - ✅ Success message: "Password changed successfully!"
   - ✅ Modal closes after 2 seconds
   - ✅ Profile popup closes automatically
   - ✅ You remain logged in

### Test 5: Verify Password Changed (2 min)
1. Click logout button
2. **Login with OLD password:** `Admin` / `123456`
3. **Expected:** ❌ Login fails
4. **Login with NEW password:** `Admin` / `newpass123`
5. **Expected:** ✅ Login succeeds

### Test 6: Change Password - Error Cases (1 min)
**Wrong Current Password:**
1. Open profile popup → Change Password
2. Current: `wrongpassword`
3. New: `another123`
4. Confirm: `another123`
5. **Expected:** ❌ Error: "Current password is incorrect"

**Password Too Short:**
1. Open profile popup → Change Password
2. Current: `newpass123`
3. New: `abc` (only 3 chars)
4. Confirm: `abc`
5. **Expected:** ❌ Error: "New password must be at least 6 characters"

**Passwords Don't Match:**
1. Open profile popup → Change Password
2. Current: `newpass123`
3. New: `password123`
4. Confirm: `password456` (different)
5. **Expected:** ❌ Error: "Passwords do not match"

---

## 🎭 Multi-Role Testing (Optional, 5 min)

### Test with Receptionist
1. Logout from Admin
2. Login: `Receptionist` / `12345`
3. Open profile popup
4. **Verify:** 
   - Shows Receptionist name
   - Shows Receptionist role
   - Shows Receptionist's specific data

### Test with Other Roles
If you have other role accounts:
- HOD
- Radiologist
- Technician
- Nurse
- PG Student
- Intern
- UG Student

Each should show their own data from PostgreSQL.

---

## 📱 Mobile Testing (Optional, 3 min)

### Desktop Browser Mobile Emulation
1. Press **F12** (Chrome DevTools)
2. Click **Toggle Device Toolbar** (Ctrl+Shift+M)
3. Select device: **iPhone 12 Pro** or **iPad Air**
4. Refresh page
5. Login and open profile popup
6. **Verify:**
   - Popup is responsive
   - Text is readable
   - Buttons are touchable
   - Password modal fits screen

---

## ✅ Success Criteria

**After these tests, you should confirm:**
- [x] Profile popup opens when clicking profile section ✅
- [x] Profile popup shows real PostgreSQL data ✅
- [x] Profile popup closes with click outside / ESC / × button ✅
- [x] Logout button works independently ✅
- [x] Change password validates correctly ✅
- [x] Change password updates database ✅
- [x] New password works for login ✅
- [x] Error messages display for invalid input ✅

---

## 🐛 Common Issues & Fixes

### Issue: "Profile popup not opening"
**Check:**
```powershell
# Frontend console (F12)
# Look for: "Cannot GET /api/auth/me" error
```
**Fix:** Verify backend is running on https://localhost:7001

### Issue: "All fields show 'Not provided'"
**Check:**
```powershell
# PostgreSQL - Verify user data exists
SELECT username, name, role, department, phonenumber, email 
FROM radiologyusers 
WHERE username = 'Admin';
```
**Fix:** Update user record in database with real data

### Issue: "Password change fails with 401"
**Check:**
```powershell
# Browser console
# Look for: Authorization header in network tab
```
**Fix:** Logout and login again to refresh token

### Issue: "CORS error"
**Check:**
```powershell
# Backend console
# Look for: "CORS policy" error
```
**Fix:** Verify frontend URL in backend CORS configuration:
- File: `backend/Radiology.Api/Program.cs`
- Origin: `http://172.31.99.204:4200`

---

## 🎯 Reset Admin Password (If Needed)

If you changed Admin password and forgot it:

### Method 1: Via Database
```sql
-- Connect to PostgreSQL
-- Set password back to '123456'
UPDATE radiologyusers 
SET password = '$2a$10$8K1p/a1dL1LgcxkuUy.4Tu5zQm5kPOp6j8uxHJKMj0OqN2Z8P.c2i'
WHERE username = 'Admin';
```

### Method 2: Via Backend
1. Stop backend (Ctrl+C)
2. Run backend in debug mode
3. Add breakpoint in `AuthService.ChangePasswordAsync`
4. Manually reset in database

---

## 📊 Expected Database State

After testing, your `radiologyusers` table should have:

```sql
SELECT username, 
       CASE 
         WHEN password LIKE '$2a$%' THEN 'BCrypt Hash (Changed)'
         ELSE 'Plain/Dev Password'
       END as password_status
FROM radiologyusers;
```

**Expected Results:**
- Admin: BCrypt Hash (Changed) ← Password was changed in testing
- Others: Plain/Dev Password ← Not tested yet

---

## 🎨 Visual Checklist

When profile popup opens, verify:
- [x] Green theme matches sidebar (#176B5B)
- [x] Poppins font is consistent
- [x] Avatar shows correct initials
- [x] Text is crisp and readable
- [x] Buttons have hover effects
- [x] Animations are smooth (slide-in)
- [x] Overlay is semi-transparent
- [x] No layout shifts or flickers
- [x] Mobile responsive (if testing mobile)

---

## 🚨 Stop Testing If You See

**STOP and report if:**
1. ❌ Login page broken (can't login at all)
2. ❌ Sidebar navigation broken (can't access other pages)
3. ❌ Logout button broken (can't logout)
4. ❌ White screen / blank page
5. ❌ Console full of red errors
6. ❌ Backend crashes when opening profile

**These indicate a critical issue - don't proceed with testing.**

---

## 📝 Test Report Template

After testing, fill this out:

```
=== USER PROFILE TESTING REPORT ===
Date: __________
Tester: __________
Environment: Local Development

✅ PASSED Tests:
- [ ] Profile popup opens
- [ ] Profile data displays
- [ ] Profile popup closes
- [ ] Logout button independent
- [ ] Password change success
- [ ] Password change validation
- [ ] Password persists after change

❌ FAILED Tests:
- [ ] (List any that failed)

🐛 Issues Found:
1. (Describe issue)
2. (Describe issue)

📸 Screenshots:
- Attached: (Y/N)

🎯 Overall Status: PASS / FAIL / PARTIAL

💬 Additional Notes:
(Any other observations)
```

---

## 🎓 Training Users

After successful testing, brief your users:

**To view your profile:**
1. Look at the bottom of the green sidebar
2. Click on your name or avatar
3. Your profile information will appear

**To change your password:**
1. Open your profile
2. Click "Change Password"
3. Enter current password
4. Enter new password (minimum 6 characters)
5. Confirm new password
6. Click "Change Password"

**Security tip:** 
Choose a strong password with letters, numbers, and symbols. Never share your password.

---

**Testing Time Estimate:** 15-20 minutes total
**Status:** Ready for immediate testing
**Last Updated:** December 3, 2024
