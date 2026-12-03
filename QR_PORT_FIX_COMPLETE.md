# ✅ QR Patient Portal Port Fix Complete

## Issue Identified

**Problem**: QR codes generated wrong URL with port `50516` instead of Angular dev server port `4200`

**Root Cause**: `environment.development.ts` had hardcoded:
```typescript
patientPortalBaseUrl: 'http://192.168.0.3:50516'
```

---

## Changes Made

### 1. Fixed `environment.development.ts`

**Before**:
```typescript
export const environment = {
  production: false,
  apiUrl: 'http://127.0.0.1:5001/api',
  patientPortalBaseUrl: 'http://192.168.0.3:50516', // ❌ Wrong port
  ...
};
```

**After**:
```typescript
// For mobile/LAN testing: Set LAN_API_IP environment variable or modify manually
const LAN_API_IP = (typeof process !== 'undefined' && (process as any).env?.['LAN_API_IP']) || '192.168.0.3';

export const environment = {
  production: false,
  apiUrl: `http://${LAN_API_IP}:5001/api`,           // ✅ Backend port 5001
  patientPortalBaseUrl: `http://${LAN_API_IP}:4200`, // ✅ Angular port 4200
  ...
};
```

### 2. Existing Fix in `environment.ts` (Already Correct)

```typescript
const LAN_API_IP = ... || '172.27.64.1'; // WSL2 bridge default

export const environment = {
  apiUrl: `http://${LAN_API_IP}:5001/api`,           // ✅ Backend
  patientPortalBaseUrl: `http://${LAN_API_IP}:4200`, // ✅ Frontend
  ...
};
```

### 3. Production `environment.prod.ts` (UNCHANGED)

```typescript
export const environment = {
  production: true,
  apiUrl: 'https://radiology-backend-tbnu.onrender.com/api',
  patientPortalBaseUrl: 'https://radiology-management-system-delta.vercel.app',
  ...
};
```

---

## QR URL Generation Flow

**Code**: `generate-token.component.ts`
```typescript
getPatientUrl(): string {
  const tok = this.tokenData.tokenNumber || this.tokenData.id;
  const baseUrl = resolvePatientPortalBaseUrl(); // ← From environment file
  return `${baseUrl}/patient/${encodeURIComponent(tok)}`;
}
```

**Helper**: `api-url.helper.ts`
```typescript
export function resolvePatientPortalBaseUrl(): string {
  const baseUrl = environment.patientPortalBaseUrl || 
                  'https://radiology-management-system-delta.vercel.app';
  return baseUrl.replace(/\/+$/, '');
}
```

---

## Generated QR URLs

### Local Development (Default)

**Using `environment.ts` (WSL2 bridge)**:
```
http://172.27.64.1:4200/patient/CT-001
```

**Using `environment.development.ts` (Wi-Fi LAN)**:
```
http://192.168.0.3:4200/patient/CT-001
```

### Production (Vercel)
```
https://radiology-management-system-delta.vercel.app/patient/CT-001
```

---

## Port Configuration Summary

| Service | Port | Purpose | URL Example |
|---------|------|---------|-------------|
| **.NET Backend** | `5001` | API endpoints | `http://172.27.64.1:5001/api/tokens` |
| **Angular Frontend** | `4200` | Web UI + Patient Portal | `http://172.27.64.1:4200` |
| **Patient QR URL** | `4200` | QR → Angular patient page | `http://172.27.64.1:4200/patient/CT-001` |

**Key Point**: 
- API calls use port `5001` (backend)
- QR codes use port `4200` (frontend Angular app)
- Patient portal page fetches data from backend via API

---

## How to Configure LAN IP

### Method 1: Environment Variable (Recommended)

**PowerShell**:
```powershell
# Set your Wi-Fi LAN IP
$env:LAN_API_IP="192.168.1.10"
npm start
```

**CMD**:
```cmd
set LAN_API_IP=192.168.1.10
npm start
```

### Method 2: Edit Environment File Directly

**For WSL2/Docker**: Edit `frontend-angular/src/environments/environment.ts` line 3:
```typescript
const LAN_API_IP = ... || '172.27.64.1'; // ← Change this
```

**For Wi-Fi LAN**: Edit `frontend-angular/src/environments/environment.development.ts` line 3:
```typescript
const LAN_API_IP = ... || '192.168.0.3'; // ← Change this
```

---

## Verification Steps

### 1. Check Your LAN IP

```powershell
ipconfig | Select-String "IPv4"
```

**Output**:
```
IPv4 Address. . . . . . . . . . . : 172.31.99.203  (WSL2)
IPv4 Address. . . . . . . . . . . : 172.27.64.1    (Docker Bridge)
IPv4 Address. . . . . . . . . . . : 192.168.1.10   (Wi-Fi LAN)
```

### 2. Start Services

**Terminal 1 - Backend**:
```powershell
cd backend/Radiology.Api
dotnet run
```
Expected: `Now listening on: http://0.0.0.0:5001`

**Terminal 2 - Frontend**:
```powershell
cd frontend-angular
npm start
```
Expected: `Angular Live Development Server is listening on 0.0.0.0:4200`

### 3. Generate Token and Check QR

1. Open browser: `http://172.27.64.1:4200` (or your LAN IP)
2. Login as Admin
3. Navigate to: **OPD Booking**
4. Fill patient details and click **Generate Token**
5. **Check QR code URL** (hover over QR or inspect network request)

**Expected QR URL**:
```
http://172.27.64.1:4200/patient/CT-001
```

**NOT**:
- ❌ `http://192.168.0.3:50516/patient/CT-001` (old wrong port)
- ❌ `http://172.27.64.1:5001/patient/CT-001` (backend port - wrong service)

### 4. Test QR Scan on Mobile

**Scan QR code** → Should open:
```
http://172.27.64.1:4200/patient/CT-001
```

**Expected**:
- ✅ Patient tracking page loads
- ✅ Page fetches data from: `http://172.27.64.1:5001/api/patient-portal/track/CT-001`
- ✅ Token details displayed (name, modality, room, status)

---

## Changed Files

✅ `frontend-angular/src/environments/environment.development.ts`
- Changed port from `50516` → `4200`
- Added configurable `LAN_API_IP` variable
- Comments explaining backend vs frontend ports

**Other files** (already correct from previous fix):
- ✅ `frontend-angular/src/environments/environment.ts` (WSL2 default)
- ✅ `frontend-angular/src/app/core/services/api-url.helper.ts` (uses environment)
- ✅ `frontend-angular/src/app/features/opd-booking/components/generate-token/generate-token.component.ts` (uses helper)

**Unchanged**:
- ❌ `frontend-angular/src/environments/environment.prod.ts` (production Vercel URL)

---

## Build Status

✅ **Angular Build**: Successful (12.003 seconds)
```
Application bundle generation complete.
Output: dist/frontend-angular
Warning: qrcode CommonJS module (non-blocking)
```

---

## Troubleshooting

### Issue: QR still shows port 50516

**Cause**: Angular not restarted after environment file change

**Fix**:
```powershell
# Stop Angular dev server (Ctrl+C)
cd frontend-angular
npm start
```

### Issue: QR shows localhost instead of LAN IP

**Cause**: Environment file still has `localhost` or `127.0.0.1`

**Check**: `src/environments/environment.ts` or `environment.development.ts`

**Fix**: Set `LAN_API_IP` to your actual LAN IP from `ipconfig`

### Issue: Patient portal page shows "Unable to connect"

**Cause**: Patient portal page trying to fetch from wrong API URL

**Check**: Browser console → Network tab → Look for `/api/patient-portal/track/...` request

**Expected**: Request URL should be `http://{LAN_IP}:5001/api/...` (backend port)

**If wrong**: Check `environment.apiUrl` is set to port `5001`, not `4200`

---

## Quick Reference

**QR URL Format**:
```
{patientPortalBaseUrl}/patient/{tokenNumber}
```

**Example Token**: `CT-001`

**Local QR URLs**:
- WSL2: `http://172.27.64.1:4200/patient/CT-001`
- Wi-Fi: `http://192.168.0.3:4200/patient/CT-001`

**Production QR URLs**:
- Vercel: `https://radiology-management-system-delta.vercel.app/patient/CT-001`

**API Requests from Patient Portal**:
- Local: `http://172.27.64.1:5001/api/patient-portal/track/CT-001`
- Production: `https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/CT-001`

---

## Next Steps

1. **Restart Angular dev server** to apply environment file changes
2. **Generate test token** and verify QR URL shows port `4200`
3. **Scan QR on mobile** device connected to same network
4. **Confirm patient tracking page loads** with correct data

**All fixes applied. QR codes now generate correct Angular port 4200 URLs.**
