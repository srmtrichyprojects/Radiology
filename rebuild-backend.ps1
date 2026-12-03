# Script to force rebuild backend after stopping any running instances

Write-Host "=== Radiology Backend Rebuild Script ===" -ForegroundColor Cyan
Write-Host ""

# Step 1: Stop any running backend processes
Write-Host "Step 1: Stopping any running Radiology.Api processes..." -ForegroundColor Yellow
$processes = Get-Process -Name "Radiology.Api" -ErrorAction SilentlyContinue
if ($processes) {
    $processes | ForEach-Object {
        Write-Host "  Stopping process $($_.Id)..." -ForegroundColor Gray
        Stop-Process -Id $_.Id -Force
    }
    Start-Sleep -Seconds 2
    Write-Host "  ✓ Processes stopped" -ForegroundColor Green
} else {
    Write-Host "  No running processes found" -ForegroundColor Gray
}

# Step 2: Clean build output
Write-Host ""
Write-Host "Step 2: Cleaning build output..." -ForegroundColor Yellow
Set-Location "backend\Radiology.Api"
dotnet clean --verbosity quiet
if ($LASTEXITCODE -eq 0) {
    Write-Host "  ✓ Clean completed" -ForegroundColor Green
} else {
    Write-Host "  ✗ Clean failed" -ForegroundColor Red
    exit 1
}

# Step 3: Rebuild
Write-Host ""
Write-Host "Step 3: Building project..." -ForegroundColor Yellow
dotnet build --no-incremental
if ($LASTEXITCODE -eq 0) {
    Write-Host "  ✓ Build completed successfully" -ForegroundColor Green
} else {
    Write-Host "  ✗ Build failed" -ForegroundColor Red
    exit 1
}

# Step 4: Verify DLL timestamp
Write-Host ""
Write-Host "Step 4: Verifying DLL was updated..." -ForegroundColor Yellow
$dll = Get-Item "bin\Debug\net10.0\Radiology.Api.dll"
$source = Get-Item "Controllers\ResourceControllers.cs"
Write-Host "  DLL LastWriteTime: $($dll.LastWriteTime)" -ForegroundColor Gray
Write-Host "  Source LastWriteTime: $($source.LastWriteTime)" -ForegroundColor Gray

if ($dll.LastWriteTime -gt $source.LastWriteTime) {
    Write-Host "  ✓ DLL is newer than source - build successful" -ForegroundColor Green
} else {
    Write-Host "  ✗ DLL is older than source - build may have failed" -ForegroundColor Red
}

Write-Host ""
Write-Host "=== Rebuild Complete ===" -ForegroundColor Cyan
Write-Host "You can now start the backend with:" -ForegroundColor Yellow
Write-Host "  cd backend\Radiology.Api" -ForegroundColor Gray
Write-Host "  dotnet run" -ForegroundColor Gray
