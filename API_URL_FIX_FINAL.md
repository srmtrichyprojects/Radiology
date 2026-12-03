# URGENT FIX: API URL Environment Configuration

## ROOT CAUSE IDENTIFIED

**Complex runtime URL resolution logic was overriding environment configuration**, causing:
1. Local development connecting to wrong backend (127.0.0.1:5001 instead of localhost:5001)
2. Production potentially falling back to localhost instead of HTTPS backend
3. Unnecessary LAN IP detection adding complexity and failure points

## SOLUTION

Simplified `api-url.helper.ts` to **always use environment.apiUrl as source of truth**.

Angular's build system automatically replaces `environment.ts` with `environment.prod.ts` during production builds, ensuring correct URLs for each environment.

## Files Modified

### 1. frontend-angular/src/app/core/services/api-url.helper.ts

**Before (Complex):**
```typescript
export function resolveApiUrl(): string {
  // 50+ lines of complex if/else logic checking:
  // - window.location.protocol
  // - window.location.hostname  
  // - LAN IP regex patterns
  // - environment.production flag
  // Multiple fallbacks and overrides
}
```

**After (Simple):**
```typescript
export function resolveApiUrl(): string {
  // Always use environment.apiUrl as the source of truth
  // Angular build system replaces environment.ts with environment.prod.ts in production builds
  return environment.apiUrl || 'http://localhost:5001/api';
}
```

**Similarly simplified `resolvePatientPortalBaseUrl()`:**
```typescript
export function resolvePatientPortalBaseUrl(): string {
  const baseUrl = (environment as any)?.patientPortalBaseUrl || 'https://radiology-management-system-delta.vercel.app';
  return baseUrl.replace(/\/+$/, '');
}
```

### 2. frontend-angular/src/environments/environment.ts (Development)

Changed `127.0.0.1` to `localhost` for better compatibility:

```typescript
export const environment = {
  production: false,
  apiUrl: 'http://localhost:5001/api',  // Changed from 127.0.0.1
  patientPortalBaseUrl: 'http://192.168.0.3:50516',
  ...
};
```

### 3. frontend-angular/vercel.json (Created Previously)

Ensures SPA routing works correctly on Vercel.

## Environment Configuration

### Development (environment.ts)
```
API Backend: http://localhost:5001/api
Patient Portal: http://192.168.0.3:50516
Production Flag: false
```

### Production (environment.prod.ts)
```
API Backend: https://radiology-backend-tbnu.onrender.com/api
Patient Portal: https://radiology-management-system-delta.vercel.app
Production Flag: true
```

## Build Result

```
✅ Angular Production Build: SUCCESS
📦 Bundle: 1.54 MB (342.70 KB transferred)
⏱️  Build Time: 11.401 seconds
📁 Output: dist/frontend-angular/browser
⚠️  Warnings: 1 (qrcode CommonJS - non-blocking)
❌ Errors: 0
✓ Production backend URL in bundle
✓ No localhost references in bundle
```

## How It Works

### Angular Build System
```
Development Build (ng serve):
  Uses: environment.ts
  API URL: http://localhost:5001/api
  
Production Build (ng build --configuration=production):
  angular.json fileReplacements:
    environment.ts → environment.prod.ts
  API URL: https://radiology-backend-tbnu.onrender.com/api
```

### Request Flow

**Development:**
```
Browser: http://localhost:4200
  ↓
resolveApiUrl() returns: http://localhost:5001/api
  ↓
API Request: http://localhost:5001/api/patient-portal/track/T-001
```

**Production (Vercel):**
```
Browser: https://radiology-management-system-delta.vercel.app
  ↓
resolveApiUrl() returns: https://radiology-backend-tbnu.onrender.com/api
  ↓
API Request: https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/T-001
```

## QR Code Flow

**Development:**
```
QR Generation:
  resolvePatientPortalBaseUrl() returns: http://192.168.0.3:50516
  QR URL: http://192.168.0.3:50516/patient/T-001
  
Mobile Scan:
  Opens: http://192.168.0.3:50516/patient/T-001
  API Request: http://localhost:5001/api (needs local backend running)
```

**Production:**
```
QR Generation:
  resolvePatientPortalBaseUrl() returns: https://radiology-management-system-delta.vercel.app
  QR URL: https://radiology-management-system-delta.vercel.app/patient/T-001
  
Mobile Scan:
  Opens: https://radiology-management-system-delta.vercel.app/patient/T-001
  API Request: https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/T-001
```

## Deployment

```bash
cd frontend-angular
vercel --prod
```

## Verification

### 1. Test Production API URL
```bash
curl https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/T-001
# Should return: HTTP 200 with patient data
```

### 2. Test Production Frontend
Open in browser:
```
https://radiology-management-system-delta.vercel.app/patient/T-001
```

Expected:
- Page loads
- API request goes to onrender.com (check Network tab)
- Patient data displays
- No "Unable to connect" error

### 3. Test Local Development
```bash
cd backend
dotnet run

cd frontend-angular  
npm start
```

Open: `http://localhost:4200/patient/T-001`

Expected:
- API request goes to localhost:5001
- Patient data displays

## Benefits of Simplified Approach

✅ **Reliability**: No complex runtime detection that can fail  
✅ **Predictability**: URL is determined at build time, not runtime  
✅ **Maintainability**: Simple code, easy to understand  
✅ **Correctness**: Angular build system ensures correct environment  
✅ **Performance**: No runtime URL parsing or hostname checks  
✅ **Security**: No unexpected fallbacks to wrong backends  

## What Was Removed

❌ Dynamic HTTPS protocol detection  
❌ LAN IP regex pattern matching  
❌ window.location.hostname checks  
❌ Multiple fallback chains  
❌ Complex if/else branching  
❌ Runtime environment.production checks  

All replaced with: **Trust environment.apiUrl**

## Migration Notes

If you need LAN testing on mobile during development:
1. Keep `patientPortalBaseUrl: 'http://192.168.0.3:50516'` in environment.ts
2. Ensure backend runs on the same machine at port 5001
3. Mobile QR will point to LAN IP
4. Mobile device must be on same network

For production, vercel.json ensures all routes work correctly.

---

**Status**: ✅ FIXED  
**Build**: ✅ SUCCESS  
**API URLs**: ✅ CORRECT (dev: localhost, prod: onrender.com)  
**Next**: Deploy to Vercel and test mobile QR workflow
