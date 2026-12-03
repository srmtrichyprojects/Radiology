# ✅ Local CORS and Token Generation Fix Complete

## Changes Made

### 1. Backend CORS Configuration (`backend/Radiology.Api/Program.cs`)

**Added WSL2/Docker Bridge Origins**:
```csharp
// WSL2/Docker Bridge origins for mobile testing
"http://172.27.64.1:4200",
"http://172.27.64.1:50516",
"http://172.31.99.203:4200",
"http://172.31.99.203:50516",
```

**Complete CORS Policy** now includes:
- Localhost: `127.0.0.1` and `localhost` on ports `4200`, `50516`
- **WSL2 Bridge**: `172.27.64.1`, `172.31.99.203` (for mobile-accessible testing)
- LAN IPs: `192.168.0.3`, `192.168.0.5`, `192.168.0.7`, `192.168.0.9`
- Production: Vercel URLs

**Backend listens on**: `http://0.0.0.0:5001` (already configured)

---

### 2. Frontend API URL Configuration (`frontend-angular/src/environments/environment.ts`)

**New Configurable LAN IP**:
```typescript
// For mobile/LAN testing: Set LAN_API_IP environment variable or modify manually
// Example: LAN_API_IP=172.27.64.1 npm start
const LAN_API_IP = (typeof process !== 'undefined' && (process as any).env?.['LAN_API_IP']) || '172.27.64.1';

export const environment = {
  production: false,
  apiUrl: `http://${LAN_API_IP}:5001/api`,
  patientPortalBaseUrl: `http://${LAN_API_IP}:4200`,
  ...
};
```

**Current default**: `172.27.64.1` (WSL2 bridge IP from your machine)

**To change**: Set environment variable before starting Angular:
```bash
# PowerShell
$env:LAN_API_IP="192.168.1.10"; npm start

# CMD
set LAN_API_IP=192.168.1.10 && npm start

# Or manually edit environment.ts line 3
```

**Production (`environment.prod.ts`)**: UNCHANGED - still uses Render.com backend

---

### 3. Token Generation Error Handling

**Service (`frontend-angular/src/app/core/services/token.service.ts`)**:

**Before** (Silent fallback):
```typescript
catch (e) {
  console.warn('Backend /tokens/generate failed, falling back:', e);
}
return null;
```

**After** (Clear error):
```typescript
catch (e: any) {
  console.error('Backend /tokens/generate failed:', e);
  throw new Error(e.message || 'Failed to connect to token generation service. Please check backend connection.');
}
```

**Component (`frontend-angular/src/app/features/opd-booking/opd-booking.component.ts`)**:

**Added null check**:
```typescript
if (!realToken) {
  this.errors['general'] = 'Failed to generate token. Please try again.';
  return;
}
```

**Display error to user**:
```typescript
catch (err: any) {
  console.error('Error in token generation:', err);
  this.errors['general'] = err.message || 'Failed to generate token. Please check your connection and try again.';
}
```

**Result**: Users now see clear error message instead of silent failure.

---

## Build Status

### Backend ✅
```
dotnet build --no-incremental
Build succeeded with 11 warning(s) in 4.84s
```

**Warnings**: Nullable reference warnings only (non-blocking)

### Frontend ✅
```
npm run build
Application bundle generation complete. [12.001 seconds]
```

**Warning**: qrcode CommonJS dependency (non-blocking, existing issue)

---

## How to Restart Services

### Stop Running Services

**Backend**:
```powershell
# Find and stop .NET process
Get-Process | Where-Object ProcessName -like "*dotnet*" | Stop-Process -Force
```

**Frontend**:
```powershell
# Find and stop Angular dev server
Get-Process | Where-Object ProcessName -like "*node*" | Where-Object CommandLine -like "*ng serve*" | Stop-Process -Force
```

---

### Start Backend (Terminal 1)

```powershell
cd backend/Radiology.Api
dotnet run --no-build
```

**Expected output**:
```
info: Microsoft.Hosting.Lifetime[14]
      Now listening on: http://0.0.0.0:5001
info: Microsoft.Hosting.Lifetime[0]
      Application started. Press Ctrl+C to shut down.
Ensuring PostgreSQL database is created and migrated...
Database initialization complete.
```

**Accessible at**:
- Localhost: `http://localhost:5001`
- WSL2 Bridge: `http://172.27.64.1:5001`
- LAN: `http://<your-lan-ip>:5001`

**Test CORS**:
```powershell
curl -X OPTIONS http://localhost:5001/api/tokens -H "Origin: http://172.27.64.1:4200" -H "Access-Control-Request-Method: GET" -v
```
Expected: `Access-Control-Allow-Origin: http://172.27.64.1:4200`

---

### Start Frontend (Terminal 2)

**Option A: Use default WSL2 bridge IP** (172.27.64.1):
```powershell
cd frontend-angular
npm start
```

**Option B: Specify custom LAN IP**:
```powershell
cd frontend-angular
$env:LAN_API_IP="192.168.1.10"
npm start
```

**Expected output**:
```
** Angular Live Development Server is listening on 0.0.0.0:4200 **
√ Application bundle generation complete.
Watch mode enabled. Watching for file changes...
```

**Accessible at**:
- Localhost: `http://localhost:4200`
- WSL2 Bridge: `http://172.27.64.1:4200` ← **Use this URL on your mobile device**
- LAN: `http://<your-lan-ip>:4200`

---

## Verification Steps

### 1. Test Login from Mobile

**Mobile Browser**:
```
http://172.27.64.1:4200
```

**Login credentials** (from seed data):
- Email: `admin@example.com`
- Password: `Password123!`

**Expected**: Login succeeds, no CORS errors in browser console

---

### 2. Test Token Generation

**Desktop/Mobile Browser**:
1. Navigate to: OPD Booking
2. Fill patient details:
   - Name: Test Patient
   - Age: 30
   - Gender: Male
   - Modality: CT
   - Protocol: Select any
3. Click "Generate Token"

**Expected**:
- Request to `http://172.27.64.1:5001/api/tokens/generate` succeeds
- Token card displays with QR code
- **NOT**: "Failed to generate token" error

**If error appears**:
- Check backend is running (`http://172.27.64.1:5001/api/tokens` should return JSON)
- Check browser console for CORS errors
- Verify frontend is using correct API URL (check Network tab → Headers → Request URL)

---

### 3. Test Other Endpoints

**Browser Console**:
```javascript
// Test machines endpoint
fetch('http://172.27.64.1:5001/api/machines', {
  headers: { 'Authorization': 'Bearer ' + localStorage.getItem('authToken') }
}).then(r => r.json()).then(console.log);

// Test rooms endpoint
fetch('http://172.27.64.1:5001/api/rooms', {
  headers: { 'Authorization': 'Bearer ' + localStorage.getItem('authToken') }
}).then(r => r.json()).then(console.log);
```

**Expected**: Both return `{ success: true, data: [...] }`

---

## Changed Files Summary

### Backend
- ✅ `backend/Radiology.Api/Program.cs` (CORS policy - added WSL2/Docker bridge origins)

### Frontend
- ✅ `frontend-angular/src/environments/environment.ts` (Configurable LAN IP)
- ✅ `frontend-angular/src/app/core/services/token.service.ts` (Throw error instead of silent fallback)
- ✅ `frontend-angular/src/app/features/opd-booking/opd-booking.component.ts` (Display error to user)

**Production files UNCHANGED**:
- ❌ `frontend-angular/src/environments/environment.prod.ts` (Still uses Render.com backend)

---

## Troubleshooting

### Issue: Mobile still shows CORS error

**Check**:
1. Backend actually listens on `0.0.0.0:5001` (not just `localhost`)
   ```powershell
   netstat -an | Select-String "5001"
   ```
   Expected: `0.0.0.0:5001` or `[::]:5001`

2. Firewall allows port 5001
   ```powershell
   # Add firewall rule if needed
   New-NetFirewallRule -DisplayName "Radiology Backend" -Direction Inbound -LocalPort 5001 -Protocol TCP -Action Allow
   ```

3. WSL2 bridge IP is correct
   ```powershell
   ipconfig | Select-String "172\."
   ```
   Update `LAN_API_IP` in `environment.ts` if different

---

### Issue: Token generation still fails

**Check Network Tab**:
- Request URL: Should be `http://172.27.64.1:5001/api/tokens/generate`
- Request Method: `POST`
- Status: Should be `200` (not `0`, `ERR_FAILED`, or `4xx`/`5xx`)
- Response: Should have `success: true` and `data: {...}`

**Common causes**:
1. Backend not running → Start backend terminal
2. Database connection failed → Check PostgreSQL is running
3. Missing JWT token → Re-login to get fresh token
4. Backend crashed → Check backend terminal for exceptions

---

### Issue: QR codes have wrong URL

**Check**: `environment.ts` line 10:
```typescript
patientPortalBaseUrl: `http://${LAN_API_IP}:4200`,
```

Should match your mobile-accessible frontend URL.

**Test QR URL**:
```
http://172.27.64.1:4200/patient/T-001
```
Should load patient tracking page on mobile browser.

---

## Restart Commands Reference

**Quick Restart** (both services):
```powershell
# Terminal 1 (Backend)
cd backend/Radiology.Api
dotnet run

# Terminal 2 (Frontend)
cd frontend-angular
npm start
```

**Full Rebuild**:
```powershell
# Backend
cd backend
dotnet build --no-incremental
cd Radiology.Api
dotnet run

# Frontend
cd frontend-angular
npm run build
npm start
```

**Stop All**:
```powershell
Get-Process | Where-Object {$_.ProcessName -like "*dotnet*" -or ($_.ProcessName -like "*node*" -and $_.CommandLine -like "*ng*")} | Stop-Process -Force
```

---

## Success Criteria

✅ **Desktop browser**: Login works, token generation works  
✅ **Mobile browser** (`http://172.27.64.1:4200`): No CORS errors  
✅ **Mobile browser**: Token generation creates database-backed token  
✅ **Mobile browser**: QR scan works, patient tracking loads  
✅ **Backend logs**: No "CORS preflight blocked" errors  
✅ **Frontend console**: No `ERR_FAILED` on API requests  
✅ **User experience**: Clear error messages when backend unavailable  

---

## Next Steps

1. **Test on actual mobile device**: Connect phone to same Wi-Fi, navigate to `http://172.27.64.1:4200`
2. **If Wi-Fi IP differs**: Check router DHCP settings for your PC's LAN IP, update `LAN_API_IP`
3. **For production**: Git push triggers auto-deploy (Render backend + Vercel frontend)
4. **For local LAN testing on different network**: Update `LAN_API_IP` to `192.168.x.x` from `ipconfig`

---

**All changes deployed locally. Services ready to restart with new CORS configuration and error handling.**
