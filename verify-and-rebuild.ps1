# Verification and Rebuild Script for Backend Auth Fix

Write-Host "`n=== BACKEND AUTH FIX VERIFICATION ===" -ForegroundColor Cyan
Write-Host ""

# Step 1: Check if backend is running
Write-Host "STEP 1: Checking for running backend processes..." -ForegroundColor Yellow
$runningProcesses = Get-Process -Name "Radiology.Api" -ErrorAction SilentlyContinue
if ($runningProcesses) {
    Write-Host "  ✗ Backend is RUNNING (PID: $($runningProcesses.Id -join ', '))" -ForegroundColor Red
    Write-Host "  This will prevent rebuild. Stopping now..." -ForegroundColor Yellow
    $runningProcesses | Stop-Process -Force
    Start-Sleep -Seconds 3
    Write-Host "  ✓ Processes stopped" -ForegroundColor Green
} else {
    Write-Host "  ✓ No backend processes running" -ForegroundColor Green
}

# Step 2: Verify source code has [AllowAnonymous]
Write-Host "`nSTEP 2: Verifying source code has [AllowAnonymous]..." -ForegroundColor Yellow
$sourceFile = "backend\Radiology.Api\Controllers\ResourceControllers.cs"
$sourceContent = Get-Content $sourceFile -Raw

if ($sourceContent -match '\[AllowAnonymous\]\s*\[HttpPost\("set-lock"\)\]') {
    Write-Host "  ✓ Source code has [AllowAnonymous] on set-lock endpoint" -ForegroundColor Green
} else {
    Write-Host "  ✗ Source code is MISSING [AllowAnonymous] on set-lock!" -ForegroundColor Red
    Write-Host "  The code change was not saved. Aborting." -ForegroundColor Red
    exit 1
}

# Step 3: Check DLL timestamps
Write-Host "`nSTEP 3: Checking DLL timestamps..." -ForegroundColor Yellow
$dllPath = "backend\Radiology.Api\bin\Debug\net10.0\Radiology.Api.dll"
$sourcePath = "backend\Radiology.Api\Controllers\ResourceControllers.cs"

if (Test-Path $dllPath) {
    $dll = Get-Item $dllPath
    $source = Get-Item $sourcePath
    
    Write-Host "  Source file modified: $($source.LastWriteTime)" -ForegroundColor Gray
    Write-Host "  DLL file built:      $($dll.LastWriteTime)" -ForegroundColor Gray
    
    if ($dll.LastWriteTime -lt $source.LastWriteTime) {
        Write-Host "  ✗ DLL is OLDER than source - rebuild required!" -ForegroundColor Red
    } else {
        Write-Host "  ✓ DLL is newer than source" -ForegroundColor Green
    }
} else {
    Write-Host "  ⚠ DLL not found - first build required" -ForegroundColor Yellow
}

# Step 4: Clean build
Write-Host "`nSTEP 4: Cleaning build artifacts..." -ForegroundColor Yellow
Push-Location "backend\Radiology.Api"
dotnet clean --verbosity quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host "  ✓ Clean succeeded" -ForegroundColor Green
} else {
    Write-Host "  ✗ Clean failed" -ForegroundColor Red
    Pop-Location
    exit 1
}

# Step 5: Build
Write-Host "`nSTEP 5: Building backend..." -ForegroundColor Yellow
dotnet build --no-incremental --verbosity minimal
if ($LASTEXITCODE -eq 0) {
    Write-Host "  ✓ Build SUCCEEDED" -ForegroundColor Green
} else {
    Write-Host "  ✗ Build FAILED" -ForegroundColor Red
    Write-Host "`nPlease check the error messages above." -ForegroundColor Yellow
    Pop-Location
    exit 1
}

# Step 6: Verify DLL was updated
Write-Host "`nSTEP 6: Verifying DLL was updated..." -ForegroundColor Yellow
$dllNew = Get-Item "bin\Debug\net10.0\Radiology.Api.dll"
$sourceNew = Get-Item "Controllers\ResourceControllers.cs"

Write-Host "  DLL built at:    $($dllNew.LastWriteTime)" -ForegroundColor Gray
Write-Host "  Source modified: $($sourceNew.LastWriteTime)" -ForegroundColor Gray

if ($dllNew.LastWriteTime -gt $sourceNew.LastWriteTime) {
    Write-Host "  ✓ DLL is NEWER than source - build successful!" -ForegroundColor Green
} else {
    Write-Host "  ✗ DLL is still OLDER than source - build may have failed silently" -ForegroundColor Red
}

Pop-Location

# Step 7: Instructions
Write-Host "`n=== BUILD COMPLETE ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Yellow
Write-Host "  1. Start the backend:" -ForegroundColor Gray
Write-Host "     cd backend\Radiology.Api" -ForegroundColor White
Write-Host "     dotnet run" -ForegroundColor White
Write-Host ""
Write-Host "  2. Test Lock/Unlock in browser" -ForegroundColor Gray
Write-Host "  3. Expected: HTTP 200 OK (not 401)" -ForegroundColor Gray
Write-Host ""
Write-Host "If still getting 401:" -ForegroundColor Yellow
Write-Host "  - Check backend console for startup errors" -ForegroundColor Gray
Write-Host "  - Verify backend is running on correct port (5001)" -ForegroundColor Gray  
Write-Host "  - Check browser DevTools Network tab for actual request headers" -ForegroundColor Gray
Write-Host ""
