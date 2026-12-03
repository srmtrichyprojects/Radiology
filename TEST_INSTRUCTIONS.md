# QR Mobile Tracking - Testing Instructions

## Quick Test (No Deployment Required)

Since the backend is already deployed and working, you can test the fix immediately:

### Option 1: Test Backend Directly
Open this URL in any browser (mobile or desktop):
```
https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/T-001
```

**Expected Result**: JSON response with patient data
```json
{
  "success": true,
  "data": {
    "tokenNumber": "T-001",
    "patientName": "Priya Sharma",
    "status": "active",
    ...
  }
}
```

### Option 2: Test with Browser Console
1. Open https://radiology-management-system-delta.vercel.app in mobile browser
2. Navigate to: https://radiology-management-system-delta.vercel.app/patient/T-001
3. Open browser DevTools console (if on mobile, use Chrome remote debugging)
4. Check for errors or successful data loading

### Option 3: Local Testing (Requires Web Server)
```bash
cd frontend-angular/dist/frontend-angular/browser
python -m http.server 8080
# Or use 'npx serve -s . -p 8080'
```

Then visit: http://localhost:8080/patient/T-001

## Deployment to Vercel

### Method 1: Vercel CLI (Recommended)
```bash
cd frontend-angular
npm install -g vercel  # If not already installed
vercel --prod
```

### Method 2: Git Deploy (Automatic)
```bash
cd ../  # Root of project
git add .
git commit -m "Fix: Mobile QR patient tracking API URL resolution"
git push origin main
# Vercel will automatically deploy if connected to Git
```

### Method 3: Vercel Dashboard Upload
1. Go to https://vercel.com/dashboard
2. Select your project: radiology-management-system-delta
3. Go to Settings → Deployments
4. Upload the `frontend-angular/dist/frontend-angular/browser` folder

## Post-Deployment Verification

### 1. Check Deployment Status
Visit: https://radiology-management-system-delta.vercel.app

### 2. Test Patient Tracking Page
Visit: https://radiology-management-system-delta.vercel.app/patient/T-001

**Expected Result**: 
- Patient name: "Priya Sharma"
- Token: "T-001"
- Status: Active or waiting
- Room information displayed
- No "Unable to connect" error

### 3. Test with Mobile Device
1. Generate QR code pointing to: `https://radiology-management-system-delta.vercel.app/patient/T-001`
2. Scan with mobile phone camera
3. Page should load and display patient information
4. Check for any console errors (use Chrome remote debugging if needed)

### 4. Check Browser Network Tab
- Open DevTools → Network tab
- Navigate to patient tracking page
- Verify request to: `https://radiology-backend-tbnu.onrender.com/api/patient-portal/track/T-001`
- Status should be: **200 OK**
- Response should contain patient data

## Troubleshooting

### If Still Showing "Unable to connect"
1. Clear browser cache (Ctrl+Shift+Delete)
2. Hard refresh page (Ctrl+Shift+R or Cmd+Shift+R)
3. Check browser console for errors
4. Verify network request is going to correct URL
5. Test backend directly (see Option 1 above)

### If CORS Error Appears
Backend CORS is correctly configured for:
- https://radiology-management-system-delta.vercel.app
- https://radiology-nu.vercel.app

If using a different domain, add it to `backend/Radiology.Api/Program.cs` CORS policy.

### If Token Not Found (404)
Use one of these known working tokens:
- T-001
- T-002
- T-003
- MAM-0007

Or generate a new token through the OPD Booking interface.

## Testing Different Scenarios

### Scenario 1: Mobile QR Scan (Most Important)
- Device: Mobile phone (Android/iOS)
- Action: Scan QR code with camera
- Expected: Page opens and loads patient data
- Protocol: HTTPS (Vercel production)

### Scenario 2: Desktop Browser
- Device: Desktop computer
- Action: Navigate to patient URL directly
- Expected: Page loads patient data
- Protocol: HTTPS (Vercel production)

### Scenario 3: Local Network Testing
- Device: Mobile on same Wi-Fi as development machine
- Action: Access http://192.168.0.3:50516/patient/T-001
- Expected: Page loads from local backend
- Protocol: HTTP (development mode)

## Success Criteria

✅ Mobile QR scan opens patient tracking page  
✅ Patient data loads within 2-3 seconds  
✅ No "Unable to connect" error message  
✅ Patient name, token, and status displayed correctly  
✅ Page auto-refreshes every 7 seconds  
✅ No CORS errors in console  
✅ Network requests return 200 OK status

## Contact Information
If issues persist after deployment:
1. Check QR_MOBILE_FIX_REPORT.md for detailed analysis
2. Verify backend logs at Render.com dashboard
3. Check Vercel deployment logs
4. Test backend endpoint directly (always test this first)
