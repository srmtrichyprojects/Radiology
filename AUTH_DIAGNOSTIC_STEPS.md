# Authentication Diagnostic Steps

## Current Status
Based on the code review, the authentication implementation is correct. The issue cannot be reproduced with correct credentials.

## Root Cause Analysis

### What We Fixed
1. ✅ **Navigation Routes** - Updated `role.config.ts` to use `/admin-module/*` routes
2. ✅ **Duplicate WorkLog Prevention** - Added check in `AuthService.LoginAsync` to prevent multiple active sessions
3. ✅ **Credentials Verification** - Identified correct admin credentials in DatabaseSeeder.cs

### What We Found
- Backend returns **400 Bad Request** (not 500) when invalid credentials are used
- Correct admin credentials are:
  - `clgworkspace22@gmail.com` / `123456`
  - `admin.demo@radiology-srm.com` / `123456`
- Testing with `admin@srm.com` causes 400 error because this email doesn't exist in the database

## Step-by-Step Diagnostic Procedure

### Step 1: Verify PostgreSQL is Running
```powershell
# Check if PostgreSQL service is running
Get-Service -Name postgresql* | Select-Object Name, Status

# Or check if port 5432 is listening
Test-NetConnection -ComputerName localhost -Port 5432
```

**Expected:** Service should be "Running" and port should be accessible

---

### Step 2: Verify Database and Seed Data
```powershell
# Connect to PostgreSQL and verify admin accounts exist
$env:PGPASSWORD = "postgres"
psql -h localhost -U postgres -d radiology_db -c "SELECT ""Id"", ""EmployeeId"", ""Name"", ""Email"", ""Role"" FROM ""Users"" WHERE ""Role"" = 'Admin';"
```

**Expected Output:**
```
 Id  | EmployeeId |     Name      |            Email            | Role  
-----+------------+---------------+-----------------------------+-------
  38 | EMP-038    | System Admin  | clgworkspace22@gmail.com    | Admin
  39 | EMP-039    | Demo Admin    | admin.demo@radiology-srm.com| Admin
```

---

### Step 3: Start Backend with Logging
```powershell
cd c:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\backend\Radiology.API
dotnet run
```

**Watch for:**
- Database migration messages
- Seed data execution
- Port binding (should listen on http://localhost:5001)
- Any errors during startup

---

### Step 4: Test Login with Correct Credentials

#### Using curl:
```powershell
# Test with correct credentials
curl.exe -X POST http://localhost:5001/api/auth/login `
  -H "Content-Type: application/json" `
  -d '{\"email\":\"clgworkspace22@gmail.com\",\"password\":\"123456\"}'
```

**Expected Response (200 OK):**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "refreshToken": "...",
    "user": {
      "id": 38,
      "employee_id": "EMP-038",
      "name": "System Admin",
      "email": "clgworkspace22@gmail.com",
      "role": "Admin",
      ...
    }
  }
}
```

#### Using Browser DevTools:
1. Open browser DevTools (F12)
2. Go to Network tab
3. Navigate to login page
4. Enter credentials: `clgworkspace22@gmail.com` / `123456`
5. Click Login
6. Watch the Network tab for the POST request to `/api/auth/login`

---

### Step 5: Verify Frontend Authentication State

After successful login, open Browser DevTools Console and run:

```javascript
// Check localStorage
console.log('authToken:', localStorage.getItem('authToken'));
console.log('refreshToken:', localStorage.getItem('refreshToken'));
console.log('loggedInUser:', JSON.parse(localStorage.getItem('loggedInUser')));

// Check if auth service sees the user as authenticated
// (This requires accessing Angular's injector, which may not be directly available)
```

**Expected:**
- `authToken` should contain a JWT token
- `refreshToken` should contain a refresh token
- `loggedInUser` should contain the user object with role='Admin'

---

### Step 6: Test WorkLog Navigation

After successful login:

1. **Check Network Tab** - Ensure it's open in DevTools
2. **Click WorkLog** in sidebar menu
3. **Watch for:**
   - Should navigate to `/admin-module/worklog` (check URL bar)
   - Should NOT redirect back to `/login`
   - Should make API calls:
     - `GET /api/worklogs` with `Authorization: Bearer <token>` header
     - `GET /api/worklogs/audit` with `Authorization: Bearer <token>` header
   - Both should return 200 OK

---

### Step 7: Check for 500 Error

If you still see a 500 error:

1. **Backend Console**: The exception stack trace will appear here
2. **Copy the full stack trace**
3. **Look for:**
   - Database connection errors
   - Null reference exceptions
   - Foreign key violations
   - Any error related to WorkLog creation/retrieval

---

## Common Issues and Solutions

### Issue 1: "admin@srm.com" doesn't exist
**Solution:** Use `clgworkspace22@gmail.com` or `admin.demo@radiology-srm.com`

### Issue 2: PostgreSQL not running
**Solution:** 
```powershell
# Start PostgreSQL service
Start-Service postgresql-x64-14  # adjust version as needed
```

### Issue 3: Database not seeded
**Solution:**
```powershell
# Delete and recreate database
cd backend/Radiology.API
dotnet ef database drop -f
dotnet run  # Will auto-migrate and seed
```

### Issue 4: Token not being sent with requests
**Check:** `auth.interceptor.ts` should add `Authorization: Bearer <token>` to all API requests

**Verify in Network tab:** Each request should have the header

### Issue 5: Auth guard rejecting navigation
**Check:** 
- `localStorage.getItem('authToken')` returns a valid token
- `AuthService.isAuthenticated()` returns true
- No errors in browser console

---

## If 500 Error Persists

If you're still getting a 500 error after using correct credentials:

1. **Capture the backend exception:**
   - Run `dotnet run` in a terminal
   - Attempt login
   - Copy the FULL stack trace from the console

2. **Check these specific areas:**
   - `AuthService.LoginAsync` method
   - WorkLog creation logic
   - Database constraints on WorkLogs table
   - Any triggers on Users or WorkLogs tables

3. **Enable detailed logging:**
   ```json
   // In appsettings.Development.json
   "Logging": {
     "LogLevel": {
       "Default": "Debug",
       "Microsoft.EntityFrameworkCore": "Information"
     }
   }
   ```

---

## Expected Successful Flow

```
1. User enters: clgworkspace22@gmail.com / 123456
2. Frontend sends: POST /api/auth/login with credentials
3. Backend validates: Checks Users table, finds Id=38
4. Backend checks: Existing active WorkLog for today?
   - If yes: Skip WorkLog creation
   - If no: Create new WorkLog entry
5. Backend generates: JWT token with userId=38, role=Admin
6. Frontend receives: token + user object
7. Frontend stores: localStorage.setItem('authToken', token)
8. Frontend sets: AuthService session
9. Frontend redirects: to /admin-module/dashboard
10. User clicks: WorkLog menu item
11. Frontend navigates: to /admin-module/worklog
12. Auth guard checks: isAuthenticated() = true, allows navigation
13. WorkLog component: Makes API calls with Authorization header
14. Backend receives: Valid token, returns data
15. Frontend renders: WorkLog data
```

---

## Next Steps

Please run through Steps 1-6 and report back:

1. ✅ or ❌ PostgreSQL running?
2. ✅ or ❌ Admin accounts in database?
3. ✅ or ❌ Backend started successfully?
4. What response code from login? (200, 400, 500?)
5. If 500: **Copy the full backend exception**
6. If 200: Does WorkLog navigation work?
7. If WorkLog fails: What error appears in browser console?

This will help us identify the exact issue.
