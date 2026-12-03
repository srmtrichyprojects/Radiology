# ✅ Local LAN IP Corrected for Mobile Testing

## Changes Applied

### Updated to Actual Wi-Fi IP: `172.31.99.203`

**Before** (Incorrect IPs):
- ❌ `192.168.0.3` (wrong network)
- ❌ `172.27.64.1` (WSL2 bridge, not accessible from mobile on Wi-Fi)

**After** (Correct IP):
- ✅ `172.31.99.203` (actual Wi-Fi IPv4 address from `ipconfig`)

---

## Files Changed

### 1. `environment.ts` (Primary Development)

**Before**:
```typescript
const LAN_API_IP = ... || '172.27.64.1';
```

**After**:
```typescript
const LAN_API_IP = ... || '172.31.99.203';

export const environment = {
  apiUrl: `http://172.31.99.203:5001/api`,
  patientPortalBaseUrl: `http://172.31.99.203:4200`,
  ...
};
```

### 2. `environment.development.ts` (Fallback Development)

**Before**:
```typescript
const LAN_API_IP = ... || '192.168.0.3';
```

**After**:
```typescript
const LAN_API_IP = ... || '172.31.99.203';

export const environment = {
  apiUrl: `http://172.31.99.203:5001/api`,
  patientPortalBaseUrl: `http://172.31.99.203:4200`,
  ...
};
```

### 3. `api-url.helper.ts`

**Removed**:
```typescript
export const TARGET_LAN_IP = '192.168.0.3'; // ❌ Deleted unused constant
```

### 4. `environment.prod.ts` (UNCHANGED)

**Still uses production URLs**:
```typescript
export const environment = {
  production: true,
  apiUrl: 'https://radiology-backend-tbnu.onrender.com/api',
  patientPortalBaseUrl: 'https://radiology-management-system-delta.vercel.app',
  ...
};
```

---

## Build Status

✅ **Angular Build**: Successful (12.123 seconds)
```
Application bundle generation complete.
Output: dist/frontend-angular
Warning: qrcode CommonJS module (non-blocking)
```

---

## Configuration Summary

### Local Development URLs

**Backend API** (listens on `0.0.0.0:5001`):
```
http://172.31.99.203:5001/api
```

**Frontend UI** (ng serve on `0.0.0.0:4200`):
```
http://172.31.99.203:4200
```

**Patient Portal QR URLs**:
```
http://172.31.99.203:4200/patient/CT-001
```

---

## Mobile Testing

### 1. Connect Mobile Device

- Connect phone/tablet to **same Wi-Fi network** as development PC
- Ensure firewall allows ports `4200` and `5001`

### 2. Access from Mobile Browser

**Main Application**:
```
http://172.31.99.203:4200
```

**Login Credentials** (seed data):
- Email: `admin@example.com`
- Password: `Password123!`

### 3. Test QR Code Generation

1. Navigate to: **OPD Booking**
2. Fill patient details
3. Click: **Generate Token**
4. **Check QR code URL**:
   ```
   http://172.31.99.203:4200/patient/{TOKEN}
   ```

### 4. Scan QR Code

**Mobile QR Scanner** → Opens:
```
http://172.31.99.203:4200/patient/CT-001
```

**Expected**:
- ✅ Patient tracking page loads
- ✅ Fetches data from: `http://172.31.99.203:5001/api/patient-portal/track/CT-001`
- ✅ Displays token details (name, modality, room, status)

---

## Restart Services

### Stop Running Processes

```powershell
# Stop backend
Get-Process | Where-Object ProcessName -like "*dotnet*" | Stop-Process -Force

# Stop frontend
Get-Process | Where-Object ProcessName -like "*node*" | Where-Object CommandLine -like "*ng*" | Stop-Process -Force
```

### Start Backend (Terminal 1)

```powershell
cd backend/Radiology.Api
dotnet run
```

**Expected**:
```
Now listening on: http://0.0.0.0:5001
Ensuring PostgreSQL database is created and migrated...
Database initialization complete.
```

### Start Frontend (Terminal 2)

```powershell
cd frontend-angular
npm start
```

**Expected**:
```
Angular Live Development Server is listening on 0.0.0.0:4200
Application bundle generation complete.
```

---

## Verification Commands

### Check Backend Accessible

```powershell
curl http://172.31.99.203:5001/api/tokens -Headers @{"Authorization"="Bearer YOUR_TOKEN"}
```

**Expected**: JSON response with tokens array

### Check Frontend Accessible

**Browser**: `http://172.31.99.203:4200`

**Expected**: Login page loads

### Check CORS Working

**Browser Console**:
```javascript
fetch('http://172.31.99.203:5001/api/machines', {
  headers: { 'Authorization': 'Bearer ' + localStorage.getItem('authToken') }
})
.then(r => r.json())
.then(console.log);
```

**Expected**: Machines data, **not** CORS error

---

## Network Configuration

### Firewall Rules (If Needed)

**PowerShell (Run as Administrator)**:
```powershell
# Allow inbound connections to backend
New-NetFirewallRule -DisplayName "Radiology Backend" -Direction Inbound -LocalPort 5001 -Protocol TCP -Action Allow

# Allow inbound connections to frontend
New-NetFirewallRule -DisplayName "Radiology Frontend" -Direction Inbound -LocalPort 4200 -Protocol TCP -Action Allow
```

### Check Listening Ports

```powershell
netstat -an | Select-String "5001|4200"
```

**Expected**:
```
TCP    0.0.0.0:5001          0.0.0.0:0              LISTENING
TCP    0.0.0.0:4200          0.0.0.0:0              LISTENING
```

---

## Changed Files Summary

✅ `frontend-angular/src/environments/environment.ts` (172.31.99.203)  
✅ `frontend-angular/src/environments/environment.development.ts` (172.31.99.203)  
✅ `frontend-angular/src/app/core/services/api-url.helper.ts` (removed unused constant)  
❌ `frontend-angular/src/environments/environment.prod.ts` (UNCHANGED - production)

---

## Troubleshooting

### Issue: Mobile can't connect to 172.31.99.203

**Check IP is current**:
```powershell
ipconfig | Select-String "IPv4"
```

If IP changed, update `environment.ts` line 3:
```typescript
const LAN_API_IP = ... || '172.31.99.203'; // ← Update here
```

### Issue: Mobile shows "Unable to connect"

**Check mobile is on same Wi-Fi network**:
- PC Wi-Fi: Check network name
- Mobile Wi-Fi: Must match PC network

**Check PC firewall**:
- Windows Defender Firewall → Allow apps
- Or temporarily disable firewall to test

### Issue: CORS still blocked

**Check backend CORS includes mobile origin**:

`backend/Radiology.Api/Program.cs` should have:
```csharp
"http://172.31.99.203:4200",
"http://172.31.99.203:5001",
```

**Restart backend** after any CORS changes.

---

## Quick Reference

**Wi-Fi IP**: `172.31.99.203` (from `ipconfig`)

**Local URLs**:
- Frontend: `http://172.31.99.203:4200`
- Backend API: `http://172.31.99.203:5001/api`
- Patient Portal: `http://172.31.99.203:4200/patient/{TOKEN}`

**Production URLs** (unchanged):
- Frontend: `https://radiology-management-system-delta.vercel.app`
- Backend API: `https://radiology-backend-tbnu.onrender.com/api`

**All local development URLs now use correct Wi-Fi IP 172.31.99.203 for mobile testing.**
