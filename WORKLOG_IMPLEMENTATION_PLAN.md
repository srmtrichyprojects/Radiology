# WorkLog Module Implementation Plan

**Date:** December 3, 2026  
**Status:** Analysis Complete - Implementation Required

---

## Current State Analysis

### Existing Components Found

1. **Frontend:**
   - `frontend-angular/src/app/features/admin-module/worklog/worklog.component.ts`
   - Has basic structure for Staff Duty Log and Audit Trail
   - Uses hardcoded sample data for audit records
   - WorkLogService integration exists but limited

2. **Backend:**
   - `backend/Radiology.Api/Controllers/WorkflowControllers.cs` - WorkLogsController
   - `backend/Radiology.Infrastructure/Services/WorkflowServices.cs` - WorkLogService
   - Basic GET endpoints exist: `/api/worklogs` and `/api/worklogs/audit`

3. **Database Entities:**
   - `WorkLog` table - Has fields for login/logout tracking
   - `AuditLog` table - Has fields for clinical actions

### Current Issues

1. **Staff Duty Log:**
   - No actual login/logout tracking implementation
   - Working hours calculated from hardcoded values
   - Patients handled count not from real scans
   - Date range filters not implemented
   - Summary tiles show hardcoded zeros

2. **Audit Trail:**
   - Uses hardcoded sample audit records
   - No connection to actual bio break events
   - No connection to expert discussion events
   - Case tokens showing "–" instead of real token numbers
   - Target Specialist not populated
   - Room information not accurate

---

## Required Implementation

### Phase 1: Login/Logout Tracking

#### A. AuthService Integration

**File to Modify:** `backend/Radiology.Infrastructure/Services/AuthService.cs`

**Changes Needed:**
1. On successful login, create/update WorkLog record:
   ```csharp
   var today = DateTime.Now.ToString("yyyy-MM-dd");
   var existingLog = await _db.WorkLogs
       .FirstOrDefaultAsync(w => w.DoctorId == user.EmployeeId && w.Date == today);
   
   if (existingLog == null)
   {
       var workLog = new WorkLog
       {
           DoctorId = user.EmployeeId,
           DoctorName = user.Name,
           Date = today,
           LoginTime = DateTime.Now.ToString("hh:mm tt"),
           LogoutTime = null, // Active session
           CreatedAt = DateTime.UtcNow
       };
       _db.WorkLogs.Add(workLog);
       await _db.SaveChangesAsync();
   }
   ```

2. Store session ID in User entity or separate UserSessions table

#### B. Logout Tracking

**File to Modify:** `backend/Radiology.Infrastructure/Services/AuthService.cs`

**Changes Needed:**
1. On logout, update WorkLog record:
   ```csharp
   var today = DateTime.Now.ToString("yyyy-MM-dd");
   var workLog = await _db.WorkLogs
       .FirstOrDefaultAsync(w => w.DoctorId == userId && w.Date == today && w.LogoutTime == null);
   
   if (workLog != null)
   {
       var loginDateTime = DateTime.Parse($"{workLog.Date} {workLog.LoginTime}");
       var logoutDateTime = DateTime.Now;
       var duration = logoutDateTime - loginDateTime;
       
       workLog.LogoutTime = logoutDateTime.ToString("hh:mm tt");
       workLog.TotalHours = duration.TotalHours;
       workLog.UpdatedAt = DateTime.UtcNow;
       
       await _db.SaveChangesAsync();
   }
   ```

#### C. Active Session Handling

**File to Modify:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`

**Method:** `GetStaffDutyLogsAsync`

**Changes Needed:**
1. For records with null LogoutTime, display "Active"
2. Calculate working hours in real-time for active sessions
3. Handle timezone conversion (UTC to Asia/Kolkata)

```csharp
var dtos = list.Select(w => {
    var loginTime = w.LoginTime ?? "08:30 AM";
    var logoutTime = w.LogoutTime;
    int workingMinutes = 0;
    
    if (string.IsNullOrEmpty(logoutTime))
    {
        // Active session - calculate from login to now
        try
        {
            var loginDateTime = DateTime.Parse($"{w.Date} {loginTime}");
            var now = DateTime.Now;
            var duration = now - loginDateTime;
            workingMinutes = (int)duration.TotalMinutes;
            logoutTime = "Active";
        }
        catch
        {
            logoutTime = "Active";
        }
    }
    else
    {
        workingMinutes = (int)((w.TotalHours ?? 0) * 60);
    }
    
    return new WorkLogDto
    {
        Id = w.Id,
        Date = w.Date ?? "",
        DoctorId = w.DoctorId ?? "",
        DoctorName = w.DoctorName ?? w.Name ?? "",
        LoginTime = loginTime,
        LogoutTime = logoutTime,
        WorkingMinutes = workingMinutes,
        PatientsHandled = w.PatientsScanned ?? 0
    };
}).ToList();
```

---

### Phase 2: Patients Handled Tracking

#### A. Count Completed Scans

**File to Modify:** `backend/Radiology.Infrastructure/Services/TokenAndQueueServices.cs`

**Method:** `CompleteScanAsync` (or equivalent)

**Changes Needed:**
1. When a scan is marked complete, update WorkLog:
   ```csharp
   // After marking token as completed
   var today = DateTime.Now.ToString("yyyy-MM-dd");
   var workLog = await _db.WorkLogs
       .FirstOrDefaultAsync(w => w.DoctorId == radiologistId && w.Date == today);
   
   if (workLog != null)
   {
       workLog.PatientsScanned = (workLog.PatientsScanned ?? 0) + 1;
       workLog.UpdatedAt = DateTime.UtcNow;
       await _db.SaveChangesAsync();
   }
   ```

---

### Phase 3: Bio Break Audit Logging

#### A. Record Bio Break Start

**File to Check:** Investigation Room component or Radiologist Dashboard

**Location:** Likely in `frontend-angular/src/app/features/investigation-room/` or similar

**Backend Changes:**

**File:** `backend/Radiology.Api/Controllers/RoomsController.cs` or `WorkflowControllers.cs`

**Add Endpoint:**
```csharp
[HttpPost("bio-break/start")]
public async Task<IActionResult> StartBioBreak([FromBody] BioBreakRequest request)
{
    // Create audit log
    var audit = new AuditLog
    {
        UserId = GetCurrentUserId(),
        Action = "Bio Break Started",
        EntityName = "Room",
        EntityId = request.RoomId,
        DetailsJson = JsonSerializer.Serialize(new
        {
            DoctorName = request.DoctorName,
            Room = request.RoomName,
            Reason = "Doctor started a break. Return confirmation is required."
        }),
        PerformedBy = request.DoctorId,
        Timestamp = DateTime.Now,
        CreatedAt = DateTime.UtcNow
    };
    
    _db.AuditLogs.Add(audit);
    await _db.SaveChangesAsync();
    
    return Ok(ApiResponse<bool>.Ok(true));
}
```

#### B. Record Bio Break End

**Add Endpoint:**
```csharp
[HttpPost("bio-break/end")]
public async Task<IActionResult> EndBioBreak([FromBody] BioBreakRequest request)
{
    // Create audit log
    var audit = new AuditLog
    {
        UserId = GetCurrentUserId(),
        Action = "Bio Break Ended",
        EntityName = "Room",
        EntityId = request.RoomId,
        DetailsJson = JsonSerializer.Serialize(new
        {
            DoctorName = request.DoctorName,
            Room = request.RoomName,
            Reason = "Radiologist confirmed their return to active scanning."
        }),
        PerformedBy = request.DoctorId,
        Timestamp = DateTime.Now,
        CreatedAt = DateTime.UtcNow
    };
    
    _db.AuditLogs.Add(audit);
    await _db.SaveChangesAsync();
    
    return Ok(ApiResponse<bool>.Ok(true));
}
```

---

### Phase 4: Expert Discussion Audit Logging

#### A. Record Expert Discussion Request

**File to Modify:** Consultation service where expert discussions are created

**Location:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs` - `ConsultationService`

**Method:** `SendExpertDiscussionRequestAsync` or `SendRequestAsync`

**Changes Needed:**
```csharp
// After creating consultation request
var audit = new AuditLog
{
    UserId = requestingUserId,
    Action = "Expert Consultation",
    EntityName = "Token",
    EntityId = request.TokenNumber, // The case token
    DetailsJson = JsonSerializer.Serialize(new
    {
        RequestingDoctor = request.RequestingDoctorName,
        TargetSpecialist = request.ConsultingDoctorName,
        Room = request.RoomName,
        CaseToken = request.TokenNumber,
        ClinicalNotes = request.ClinicalNotes
    }),
    PerformedBy = request.RequestingDoctorId,
    Timestamp = DateTime.Now,
    CreatedAt = DateTime.UtcNow
};

_db.AuditLogs.Add(audit);
await _db.SaveChangesAsync();
```

---

### Phase 5: Room Reassignment Audit Logging

#### A. Record Room Transfer

**File to Modify:** `backend/Radiology.Infrastructure/Services/TokenAndQueueServices.cs`

**Method:** `TransferTokensAsync` or equivalent

**Changes Needed:**
```csharp
// After transferring token to new room
foreach (var tokenId in tokenIds)
{
    var token = await _db.Tokens.FindAsync(tokenId);
    var audit = new AuditLog
    {
        Action = "Room Reassignment",
        EntityName = "Token",
        EntityId = token.TokenNumber,
        DetailsJson = JsonSerializer.Serialize(new
        {
            FromRoom = oldRoomName,
            ToRoom = newRoomName,
            CaseToken = token.TokenNumber,
            Reason = reason
        }),
        PerformedBy = performedByDoctorId,
        Timestamp = DateTime.Now,
        CreatedAt = DateTime.UtcNow
    };
    
    _db.AuditLogs.Add(audit);
}

await _db.SaveChangesAsync();
```

---

### Phase 6: Enhanced WorkLogService

**File:** `backend/Radiology.Infrastructure/Services/WorkflowServices.cs`

**Method:** `GetAuditLogsAsync`

**Replace with:**
```csharp
public async Task<ApiResponse<List<AuditRowDto>>> GetAuditLogsAsync(
    string? doctorId = null, 
    string? category = null, 
    string? search = null)
{
    var query = _db.AuditLogs
        .AsNoTracking()
        .Where(a => a.Action == "Bio Break Started" 
                 || a.Action == "Bio Break Ended"
                 || a.Action == "Expert Consultation"
                 || a.Action == "Room Reassignment");

    if (!string.IsNullOrWhiteSpace(doctorId) && doctorId != "all")
    {
        query = query.Where(a => a.PerformedBy == doctorId);
    }

    if (!string.IsNullOrWhiteSpace(category) && category != "all")
    {
        var cat = category.ToLower();
        if (cat == "bio-break") 
            query = query.Where(a => a.Action.Contains("Bio Break"));
        else if (cat == "consultation") 
            query = query.Where(a => a.Action == "Expert Consultation");
        else if (cat == "reassignment") 
            query = query.Where(a => a.Action == "Room Reassignment");
    }

    if (!string.IsNullOrWhiteSpace(search))
    {
        var s = search.ToLower();
        query = query.Where(a =>
            a.Action.ToLower().Contains(s) ||
            (a.EntityId != null && a.EntityId.ToLower().Contains(s)) ||
            a.PerformedBy.ToLower().Contains(s) ||
            (a.DetailsJson != null && a.DetailsJson.ToLower().Contains(s))
        );
    }

    var list = await query.OrderByDescending(a => a.Timestamp).ToListAsync();
    
    var dtos = new List<AuditRowDto>();
    foreach (var a in list)
    {
        // Parse JSON details
        var details = new Dictionary<string, string>();
        if (!string.IsNullOrEmpty(a.DetailsJson))
        {
            try
            {
                details = JsonSerializer.Deserialize<Dictionary<string, string>>(a.DetailsJson) 
                    ?? new Dictionary<string, string>();
            }
            catch { }
        }
        
        dtos.Add(new AuditRowDto
        {
            Date = a.Timestamp.ToString("dd MMM yyyy"),
            Time = a.Timestamp.ToString("hh:mm tt"),
            Action = a.Action,
            DoctorName = a.PerformedBy ?? "Unknown",
            DoctorId = details.ContainsKey("DoctorId") ? details["DoctorId"] : "EMP-RAD",
            Room = details.ContainsKey("Room") ? details["Room"] : "—",
            CaseToken = details.ContainsKey("CaseToken") ? details["CaseToken"] : (a.EntityId ?? "—"),
            TargetSpecialist = details.ContainsKey("TargetSpecialist") ? details["TargetSpecialist"] : "—",
            Notes = details.ContainsKey("Reason") ? details["Reason"] 
                  : (details.ContainsKey("ClinicalNotes") ? details["ClinicalNotes"] 
                  : (a.DetailsJson ?? ""))
        });
    }

    return ApiResponse<List<AuditRowDto>>.Ok(dtos);
}
```

---

### Phase 7: Frontend Updates

#### A. Remove Hardcoded Audit Data

**File:** `frontend-angular/src/app/features/admin-module/worklog/worklog.component.ts`

**Remove:**
```typescript
readonly allAuditRows: AuditRow[] = [ /* all hardcoded data */ ];
```

**Add:**
```typescript
allAuditRows: AuditRow[] = [];
isLoadingAudit: boolean = false;

async loadAuditLogs(): Promise<void> {
  try {
    this.isLoadingAudit = true;
    const data = await this.workLogService.getAuditLogs(
      this.auditDoctorFilter,
      this.auditCategoryFilter,
      this.auditSearch
    );
    this.allAuditRows = data;
  } catch (error) {
    console.error('Error loading audit logs:', error);
    this.allAuditRows = [];
  } finally {
    this.isLoadingAudit = false;
  }
}
```

#### B. Add getAuditLogs Method to WorkLogService

**File:** `frontend-angular/src/app/core/services/worklog.service.ts`

**Add:**
```typescript
public async getAuditLogs(
  doctorId?: string,
  category?: string,
  search?: string
): Promise<any[]> {
  const apiUrl = resolveApiUrl();
  if (!apiUrl) {
    console.error('API URL not configured');
    return [];
  }

  try {
    const params: any = {};
    if (doctorId && doctorId !== 'all') params.doctorId = doctorId;
    if (category && category !== 'all') params.category = category;
    if (search) params.search = search;

    const response = await this.http.get<any>(
      `${apiUrl}/worklogs/audit`,
      {
        headers: this.getAuthHeaders(),
        params
      }
    ).toPromise();

    if (response && response.success && Array.isArray(response.data)) {
      return response.data;
    }
    return [];
  } catch (error) {
    console.error('Error fetching audit logs:', error);
    return [];
  }
}
```

#### C. Interactive Summary Tiles

**File:** `frontend-angular/src/app/features/admin-module/worklog/worklog.component.ts`

**Add Methods:**
```typescript
filterByCategory(category: string): void {
  this.auditCategoryFilter = category;
  this.loadAuditLogs();
}

// In template, add click handlers:
// <div class="summary-tile" (click)="filterByCategory('all')">
// <div class="summary-tile" (click)="filterByCategory('bio-break')">
// <div class="summary-tile" (click)="filterByCategory('consultation')">
// <div class="summary-tile" (click)="filterByCategory('reassignment')">
```

#### D. Date Range Filtering

**File:** `frontend-angular/src/app/features/admin-module/worklog/worklog.component.ts`

**Update:**
```typescript
get filteredRows(): WorklogRow[] {
  return this.allRows.filter(r => {
    const matchDoctor = this.selectedDoctor === 'all' || r.doctorId === this.selectedDoctor;
    
    let matchDate = true;
    if (this.fromDate || this.toDate) {
      const rowDate = new Date(r.date);
      if (this.fromDate) {
        const from = new Date(this.fromDate);
        matchDate = matchDate && rowDate >= from;
      }
      if (this.toDate) {
        const to = new Date(this.toDate);
        matchDate = matchDate && rowDate <= to;
      }
    }
    
    return matchDoctor && matchDate;
  });
}
```

---

## Database Schema Notes

### Existing Tables (No Changes Needed)

1. **WorkLog Table:**
   - Has all required fields: Date, DoctorId, DoctorName, LoginTime, LogoutTime, TotalHours, PatientsScanned
   - No schema changes required

2. **AuditLog Table:**
   - Has fields: Action, EntityName, EntityId, NewValues (JSON), PerformedBy, Timestamp
   - Sufficient for storing all audit events
   - No schema changes required

### Optional Enhancement: UserSessions Table

If you want better session management:

```sql
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    employee_id VARCHAR(50),
    session_token VARCHAR(500),
    login_time TIMESTAMP NOT NULL,
    logout_time TIMESTAMP,
    ip_address VARCHAR(50),
    user_agent TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
```

---

## Testing Checklist

### Staff Duty Log Tests

- [ ] Radiologist logs in → WorkLog record created with correct login time
- [ ] Verify LoginTime shows actual time (not hardcoded "08:30 AM")
- [ ] While logged in → LogoutTime shows "Active"
- [ ] While logged in → Working Hours calculated in real-time
- [ ] Radiologist logs out → LogoutTime updated with actual time
- [ ] After logout → Working Hours shows final calculated duration
- [ ] Complete a scan → Patients Handled increments by 1
- [ ] Filter by Doctor → Shows only that doctor's records
- [ ] Filter by Date Range → Shows only records in range
- [ ] Summary tiles update based on filters
- [ ] Export to Excel works with real data

### Audit Trail Tests

- [ ] Start bio break → "Bio Break Started" appears in audit
- [ ] End bio break → "Bio Break Ended" appears in audit
- [ ] Request expert discussion → "Expert Consultation" appears
- [ ] Expert Consultation shows requesting doctor name
- [ ] Expert Consultation shows Target Specialist name
- [ ] Expert Consultation shows correct Case Token (e.g., XRAY-001)
- [ ] Transfer patient to different room → "Room Reassignment" appears
- [ ] Room Reassignment shows from/to rooms
- [ ] All audit events show correct timestamp (Asia/Kolkata)
- [ ] Filter by Doctor → Shows only that doctor's events
- [ ] Filter by Action Category → Shows only matching events
- [ ] Search by token (e.g., "XRAY-001") → Finds matching records
- [ ] Click summary tile → Filters table to that category
- [ ] All Events tile → Shows all records
- [ ] Refresh page → No duplicate records

---

## Implementation Priority

### Critical (Must Have)
1. Login/Logout tracking in AuthService
2. Active session handling showing "Active"
3. Remove hardcoded audit data
4. Connect to real AuditLog table

### Important (Should Have)
1. Bio break audit logging
2. Expert discussion audit logging
3. Patients handled counter
4. Date range filtering

### Nice to Have
1. Room reassignment audit logging
2. Interactive summary tiles
3. Enhanced search functionality
4. Emergency cases tracking
5. Average scan time calculation

---

## Estimated Effort

- **Login/Logout Tracking:** 4-6 hours
- **Audit Log Integration:** 6-8 hours
- **Bio Break Logging:** 2-3 hours
- **Expert Discussion Logging:** 3-4 hours
- **Room Reassignment Logging:** 2-3 hours
- **Frontend Updates:** 4-6 hours
- **Testing & Bug Fixes:** 6-8 hours

**Total:** 27-38 hours of development work

---

## Notes

1. **Timezone Handling:**
   - Backend stores all timestamps in UTC
   - Convert to Asia/Kolkata for display
   - Use `TimeZoneInfo.ConvertTimeFromUtc()` in C#
   - Or use `DateTime.Now` for local server time if server is in correct timezone

2. **Performance Considerations:**
   - Add database indexes on WorkLog.DoctorId and WorkLog.Date
   - Add indexes on AuditLog.PerformedBy and AuditLog.Timestamp
   - Limit audit log queries to recent 90 days by default

3. **Security:**
   - Audit logs should be append-only (no deletes/updates)
   - WorkLog updates should be restricted to system/authenticated users
   - Validate user permissions before recording clinical actions

4. **Data Migration:**
   - Existing WorkLog records with hardcoded data can remain
   - New records will use actual tracking
   - Consider cleanup script to remove test data

---

## Conclusion

This plan provides a comprehensive roadmap for implementing accurate WorkLog tracking. The implementation requires coordinated changes across authentication, queue management, consultation, and audit logging systems.

**Recommended Approach:**
1. Start with login/logout tracking (Phase 1)
2. Test and verify working hours calculation
3. Implement audit logging for each clinical action incrementally
4. Update frontend to consume real data
5. Test each feature thoroughly before moving to next

**Current Status:** Ready for implementation. All necessary database tables exist. Backend services identified. Frontend components ready for integration.

