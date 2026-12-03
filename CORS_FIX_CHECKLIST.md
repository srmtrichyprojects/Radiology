# CORS Fix Verification Checklist

## Pre-Restart Checklist
- [x] Added `http://192.168.0.8:4200` to CORS allowed origins in `Program.cs`
- [x] Preserved all existing origins (localhost, LAN IPs, production URLs)
- [x] CORS middleware is correctly placed (before authentication)
- [x] `.AllowAnyHeader()`, `.AllowAnyMethod()`, `.AllowCredentials()` are configured
- [x] Angular environment.ts has `USE_LOCALHOST = true` and `apiUrl: 'http://localhost:5001/api'`

## Restart Process Checklist

### Backend (.NET API)
- [ ] Navigate to: `C:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\backend\Radiology.Api`
- [ ] Stop existing backend process (if running)
- [ ] Run: `dotnet run`
- [ ] Wait for: "Now listening on: http://0.0.0.0:5001"
- [ ] Verify Swagger is accessible: http://localhost:5001/swagger
- [ ] Check console for any startup errors

### Frontend (Angular)
- [ ] Navigate to: `C:\Users\pushp\Downloads\Radiology_Project_Admin_Module_Updated\frontend-angular`
- [ ] Stop existing frontend process (if running)
- [ ] Run: `ng serve --host 192.168.0.8 --port 4200`
- [ ] Wait for: "Angular Live Development Server is listening..."
- [ ] Verify dev server is running: http://192.168.0.8:4200

## Browser Testing Checklist
- [ ] Clear browser cache (Ctrl+Shift+Delete → Cached images and files)
- [ ] Close all browser tabs and restart browser (optional but recommended)
- [ ] Open DevTools (F12)
- [ ] Switch to Console tab
- [ ] Navigate to: http://192.168.0.8:4200

## CORS Verification Checklist

### Console Tab
- [ ] No CORS errors visible
- [ ] No messages like "blocked by CORS policy"
- [ ] API calls complete successfully (or show auth errors, NOT CORS errors)

### Network Tab
- [ ] Clear network log
- [ ] Perform an action that triggers API call (e.g., login)
- [ ] Look for OPTIONS request (preflight) - should show 200 OK
- [ ] Check response headers for OPTIONS request:
  - [ ] `Access-Control-Allow-Origin: http://192.168.0.8:4200`
  - [ ] `Access-Control-Allow-Methods` includes GET, POST, PUT, DELETE
  - [ ] `Access-Control-Allow-Credentials: true`
- [ ] Check actual API request (GET/POST) - should show 200 OK or valid error (401/404)

## Functional Testing Checklist

### Authentication
- [ ] Login page loads without CORS errors
- [ ] Can submit login form
- [ ] POST to `/api/auth/login` succeeds (or shows auth error, not CORS)
- [ ] Token is received and stored

### API Endpoints
- [ ] `/api/rooms` - Loads data or shows appropriate error
- [ ] `/api/machines` - Loads data or shows appropriate error
- [ ] `/api/tokens/scheduled` - Loads data or shows appropriate error
- [ ] `/api/consultations/doctor/101` - Loads data or shows appropriate error
- [ ] `/api/protocols` - Loads data or shows appropriate error

### Data Flow
- [ ] Can navigate between pages
- [ ] Data displays correctly
- [ ] Form submissions work
- [ ] Real-time updates work (if applicable)

## Troubleshooting Checklist (if issues persist)

### Backend Issues
- [ ] Port 5001 is not blocked by firewall
  ```powershell
  Test-NetConnection -ComputerName localhost -Port 5001
  ```
- [ ] No other process using port 5001
  ```powershell
  netstat -ano | findstr :5001
  ```
- [ ] Backend console shows no errors
- [ ] Swagger UI is accessible

### Frontend Issues
- [ ] Angular is served from `192.168.0.8:4200` (not just `localhost:4200`)
- [ ] environment.ts has `USE_LOCALHOST = true`
- [ ] No TypeScript compilation errors
- [ ] Angular dev server console shows no errors

### Network Issues
- [ ] Computer's IP address hasn't changed
  ```powershell
  ipconfig
  ```
- [ ] Firewall allows HTTP traffic on port 5001
- [ ] Browser isn't using a proxy that blocks requests

### Browser Issues
- [ ] Try incognito/private mode
- [ ] Try different browser (Chrome → Edge, or Edge → Chrome)
- [ ] Check if browser extensions are interfering (disable ad blockers)
- [ ] Hard refresh (Ctrl+Shift+R or Ctrl+F5)

## Success Criteria
✅ All items in "CORS Verification Checklist" are checked
✅ All items in "Functional Testing Checklist" are checked
✅ No CORS-related errors in browser console
✅ Application functions normally

## If Everything Works
🎉 Congratulations! The CORS fix is successfully applied and verified.

You can now:
1. Continue development
2. Test on mobile devices on the same network (using http://192.168.0.8:4200)
3. Document this configuration for team members

## If Issues Persist
Contact the development team with:
1. Screenshots of Console errors
2. Screenshots of Network tab (showing failed OPTIONS request)
3. Backend console output
4. Output of `ipconfig` command
5. Output of `netstat -ano | findstr :5001`

---

**Last Updated:** January 2025
**Applied By:** Kiro AI Assistant
**Status:** Ready for testing
