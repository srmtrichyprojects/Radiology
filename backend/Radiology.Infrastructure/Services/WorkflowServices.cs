using Microsoft.EntityFrameworkCore;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class ConsultationService : IConsultationService
{
    private readonly RadiologyDbContext _db;

    public ConsultationService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<List<ConsultationRequestDto>>> GetRequestsForDoctorAsync(string doctorId)
    {
        var cleanId = doctorId.Trim().ToLower();
        var requests = await _db.ConsultationRequests
            .Where(r => r.ToDoctorId.ToLower() == cleanId || r.FromDoctorId.ToLower() == cleanId)
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();

        var dtos = requests.Select(MapToDto).ToList();
        return ApiResponse<List<ConsultationRequestDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<ConsultationRequestDto>> SendRequestAsync(ConsultationRequestDto dto)
    {
        var req = new ConsultationRequest
        {
            Id = !string.IsNullOrWhiteSpace(dto.Id) ? dto.Id : $"req-{DateTime.UtcNow.Ticks}",
            Type = dto.Type ?? "expert_discussion",
            FromDoctorId = dto.FromDoctorId,
            FromDoctorName = dto.FromDoctorName,
            FromRoomId = dto.FromRoomId,
            FromRoomName = dto.FromRoomName,
            ToDoctorId = dto.ToDoctorId,
            ToDoctorName = dto.ToDoctorName,
            PatientId = dto.PatientId,
            TokenNumber = dto.TokenNumber,
            PatientName = dto.PatientName,
            Protocol = dto.Protocol,
            Notes = dto.Notes,
            Status = DiscussionStatus.Pending,
            CreatedAt = DateTime.UtcNow,
            TimestampStr = DateTime.UtcNow.ToString("hh:mm tt")
        };

        _db.ConsultationRequests.Add(req);

        _db.AuditLogs.Add(new AuditLog
        {
            Action = "Expert Consultation",
            TargetType = "Token",
            TargetId = dto.TokenNumber,
            PerformedBy = dto.FromDoctorName,
            PerformedByRole = "Radiologist",
            DetailsJson = $"Consultation requested with {dto.ToDoctorName}: {dto.Notes}",
            Timestamp = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return ApiResponse<ConsultationRequestDto>.Ok(MapToDto(req), "Consultation request sent.");
    }

    public async Task<ApiResponse<bool>> UpdateStatusAsync(string requestId, string status)
    {
        var req = await _db.ConsultationRequests.FindAsync(requestId);
        if (req == null) return ApiResponse<bool>.Fail("Request not found.");

        req.Status = status.ToLower() switch
        {
            "in_consultation" => DiscussionStatus.InConsultation,
            "accepted" => DiscussionStatus.InConsultation,
            "completed" => DiscussionStatus.Completed,
            "rejected" => DiscussionStatus.Rejected,
            "reassigned" => DiscussionStatus.Reassigned,
            _ => DiscussionStatus.Pending
        };

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, "Consultation status updated.");
    }

    public async Task<ApiResponse<bool>> ReassignDoctorAsync(string requestId, string newDoctorId, string newDoctorName)
    {
        var req = await _db.ConsultationRequests.FindAsync(requestId);
        if (req == null) return ApiResponse<bool>.Fail("Request not found.");

        req.ToDoctorId = newDoctorId;
        req.ToDoctorName = newDoctorName;
        req.Status = DiscussionStatus.Reassigned;

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, "Doctor reassigned.");
    }

    private static ConsultationRequestDto MapToDto(ConsultationRequest r)
    {
        return new ConsultationRequestDto
        {
            Id = r.Id,
            Type = r.Type,
            FromDoctorId = r.FromDoctorId,
            FromDoctorName = r.FromDoctorName,
            FromRoomId = r.FromRoomId,
            FromRoomName = r.FromRoomName,
            ToDoctorId = r.ToDoctorId,
            ToDoctorName = r.ToDoctorName,
            PatientId = r.PatientId,
            TokenNumber = r.TokenNumber,
            PatientName = r.PatientName,
            Protocol = r.Protocol,
            Notes = r.Notes,
            Status = r.Status.ToString().ToLower(),
            CreatedAt = r.CreatedAt.ToString("o"),
            TimestampStr = r.TimestampStr
        };
    }
}

public class StatisticsService : IStatisticsService
{
    private readonly RadiologyDbContext _db;

    public StatisticsService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<AdminMetricsDto>> GetAdminMetricsAsync()
    {
        // 1. Patients Today: patients registered today
        var todayUtc = DateTime.UtcNow.Date;
        var tomorrowUtc = todayUtc.AddDays(1);
        var todayStr = DateTime.UtcNow.ToString("yyyy-MM-dd");

        var patientsToday = await _db.Patients
            .CountAsync(p => p.CreatedAt >= todayUtc && p.CreatedAt < tomorrowUtc);

        // Fallback: also check tokens created today if patient registration date differed
        if (patientsToday == 0)
        {
            patientsToday = await _db.Tokens
                .Where(t => t.SequenceDate == todayStr)
                .Select(t => t.PatientId)
                .Distinct()
                .CountAsync();
        }

        // 2. Active Rooms: rooms currently active (available or occupied, not locked or in maintenance)
        var activeRooms = await _db.Rooms
            .CountAsync(r => (r.Status == "available" || r.Status == "occupied") && r.Status != "locked" && r.Status != "maintenance");

        // 3. Active Machines: machines currently active/available
        var activeMachines = await _db.Machines
            .CountAsync(m => (m.Status == "active" || m.Status == "available") && m.Status != "locked" && m.Status != "maintenance");

        // 4. Active Radiologists: active radiologist accounts in the database
        var activeRadiologists = await _db.Users
            .CountAsync(u => u.Role == UserRole.Radiologist && u.IsActive);

        // 5. Emergency Cases: actual emergency cases according to project priority/status rules
        var emergencyCases = await _db.Tokens
            .CountAsync(t => t.Priority == PriorityLevel.P1 && 
                             (t.Status == TokenStatus.Waiting || t.Status == TokenStatus.Called || t.Status == TokenStatus.Active));

        // 6. Patients Waiting: patients whose queue status is waiting
        var patientsWaiting = await _db.Tokens
            .CountAsync(t => t.Status == TokenStatus.Waiting);

        var metrics = new AdminMetricsDto
        {
            PatientsToday = patientsToday,
            ActiveRooms = activeRooms,
            ActiveMachines = activeMachines,
            ActiveRadiologists = activeRadiologists,
            EmergencyCases = emergencyCases,
            PatientsWaiting = patientsWaiting
        };

        return ApiResponse<AdminMetricsDto>.Ok(metrics);
    }

    public async Task<ApiResponse<DateBoundsDto>> GetDateBoundsAsync()
    {
        var minDate = await _db.Tokens
            .Where(t => !string.IsNullOrEmpty(t.SequenceDate))
            .OrderBy(t => t.SequenceDate)
            .Select(t => t.SequenceDate)
            .FirstOrDefaultAsync();

        var maxDate = await _db.Tokens
            .Where(t => !string.IsNullOrEmpty(t.SequenceDate))
            .OrderByDescending(t => t.SequenceDate)
            .Select(t => t.SequenceDate)
            .FirstOrDefaultAsync();

        return ApiResponse<DateBoundsDto>.Ok(new DateBoundsDto
        {
            MinDate = minDate ?? "2026-10-09",
            MaxDate = maxDate ?? DateTime.UtcNow.ToString("yyyy-MM-dd")
        });
    }

    public async Task<ApiResponse<RegistrationMetricsDto>> GetRegistrationMetricsAsync(string? fromDate, string? toDate)
    {
        var query = _db.Tokens.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(fromDate)) query = query.Where(t => t.SequenceDate.CompareTo(fromDate) >= 0);
        if (!string.IsNullOrWhiteSpace(toDate)) query = query.Where(t => t.SequenceDate.CompareTo(toDate) <= 0);

        var tokens = await query.ToListAsync();
        var total = tokens.Count;
        var completed = tokens.Count(t => t.Status == TokenStatus.Completed);
        var emergency = tokens.Count(t => t.Priority == PriorityLevel.P1);
        var noshow = tokens.Count(t => t.Status == TokenStatus.NoShow);

        var dto = new RegistrationMetricsDto
        {
            Total = total,
            Completed = completed,
            Emergency = emergency,
            Noshow = noshow,
            CompletedPercent = total > 0 ? (int)Math.Round((double)completed / total * 100) : 0,
            EmergencyPercent = total > 0 ? (int)Math.Round((double)emergency / total * 100) : 0,
            NoshowPercent = total > 0 ? (int)Math.Round((double)noshow / total * 100) : 0
        };

        return ApiResponse<RegistrationMetricsDto>.Ok(dto);
    }

    public async Task<ApiResponse<List<DailyRowDto>>> GetDailyRegistrationDataAsync(string? fromDate, string? toDate)
    {
        var query = _db.Tokens.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(fromDate)) query = query.Where(t => t.SequenceDate.CompareTo(fromDate) >= 0);
        if (!string.IsNullOrWhiteSpace(toDate)) query = query.Where(t => t.SequenceDate.CompareTo(toDate) <= 0);

        var tokens = await query.ToListAsync();
        var grouped = tokens.GroupBy(t => t.SequenceDate)
            .Select(g => new DailyRowDto
            {
                Date = g.Key,
                Total = g.Count(),
                Completed = g.Count(t => t.Status == TokenStatus.Completed),
                Emergency = g.Count(t => t.Priority == PriorityLevel.P1),
                Noshow = g.Count(t => t.Status == TokenStatus.NoShow)
            })
            .OrderByDescending(r => r.Date)
            .ToList();

        return ApiResponse<List<DailyRowDto>>.Ok(grouped);
    }

    public async Task<ApiResponse<ModalityDistributionResultDto>> GetModalityDistributionAsync(string? fromDate, string? toDate)
    {
        var query = _db.Tokens.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(fromDate)) query = query.Where(t => t.SequenceDate.CompareTo(fromDate) >= 0);
        if (!string.IsNullOrWhiteSpace(toDate)) query = query.Where(t => t.SequenceDate.CompareTo(toDate) <= 0);

        var tokens = await query.ToListAsync();
        var total = tokens.Count;

        var modalities = await _db.Modalities.ToListAsync();
        var items = modalities.Select(m =>
        {
            var count = tokens.Count(t => (t.ModalityId ?? "").ToLower() == m.Id.ToLower());
            return new ModalityDistributionItemDto
            {
                Id = m.Id,
                Name = m.Name,
                Color = m.Color ?? "#2563eb",
                Count = count,
                Percentage = total > 0 ? (int)Math.Round((double)count / total * 100) : 0
            };
        }).OrderByDescending(i => i.Count).ToList();

        return ApiResponse<ModalityDistributionResultDto>.Ok(new ModalityDistributionResultDto
        {
            Total = total,
            Items = items
        });
    }
}

public class WorkLogService : IWorkLogService
{
    private readonly RadiologyDbContext _db;

    public WorkLogService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<List<WorkLogDto>>> GetStaffDutyLogsAsync(string? doctorId = null)
    {
        var query = _db.WorkLogs.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(doctorId) && doctorId != "all")
        {
            query = query.Where(w => w.DoctorId == doctorId);
        }

        var list = await query.OrderByDescending(w => w.Id).ToListAsync();
        var dtos = list.Select(w => new WorkLogDto
        {
            Id = w.Id,
            Date = w.Date ?? "",
            DoctorId = w.DoctorId ?? "EMP-RAD",
            DoctorName = w.DoctorName ?? w.Name ?? "",
            LoginTime = w.LoginTime ?? "08:30 AM",
            LogoutTime = w.LogoutTime ?? "Active",
            WorkingMinutes = (int)((w.TotalHours ?? 0) * 60),
            PatientsHandled = w.PatientsScanned ?? 0
        }).ToList();

        return ApiResponse<List<WorkLogDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<List<AuditRowDto>>> GetAuditLogsAsync(string? doctorId = null, string? category = null, string? search = null)
    {
        var query = _db.AuditLogs.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(doctorId) && doctorId != "all")
        {
            query = query.Where(a => a.PerformedBy == doctorId);
        }

        if (!string.IsNullOrWhiteSpace(category) && category != "all")
        {
            var cat = category.ToLower();
            if (cat == "bio-break") query = query.Where(a => a.Action.Contains("Bio Break"));
            else if (cat == "consultation") query = query.Where(a => a.Action.Contains("Consultation"));
            else if (cat == "reassignment") query = query.Where(a => a.Action.Contains("Reassignment"));
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            query = query.Where(a =>
                a.Action.ToLower().Contains(s) ||
                a.PerformedBy.ToLower().Contains(s) ||
                (a.DetailsJson != null && a.DetailsJson.ToLower().Contains(s))
            );
        }

        var list = await query.OrderByDescending(a => a.Timestamp).ToListAsync();
        var dtos = list.Select(a => new AuditRowDto
        {
            Date = a.Timestamp.ToString("dd MMM yyyy"),
            Time = a.Timestamp.ToString("hh:mm tt"),
            Action = a.Action,
            DoctorName = a.PerformedBy,
            DoctorId = "EMP-RAD",
            Room = "X-Ray Room 1",
            CaseToken = a.TargetId,
            TargetSpecialist = "–",
            Notes = a.DetailsJson ?? ""
        }).ToList();

        return ApiResponse<List<AuditRowDto>>.Ok(dtos);
    }
}

public class PatientPortalService : IPatientPortalService
{
    private readonly RadiologyDbContext _db;

    public PatientPortalService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<PatientPortalTrackingDto>> TrackPatientAsync(string tokenNumber)
    {
        var clean = tokenNumber.Trim().ToLower();
        var token = await _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .FirstOrDefaultAsync(t => t.TokenNumber.ToLower() == clean || t.Id.ToLower() == clean);

        if (token == null)
        {
            return ApiResponse<PatientPortalTrackingDto>.Fail("Token not found.");
        }

        // Calculate queue position: tokens ahead in same room with status waiting or called
        int queuePosition = 1;
        int aheadCount = 0;
        if (token.RoomId != null)
        {
            aheadCount = await _db.Tokens
                .CountAsync(t => t.RoomId == token.RoomId &&
                                (t.Status == TokenStatus.Waiting || t.Status == TokenStatus.Called) &&
                                t.CreatedAt < token.CreatedAt);
            queuePosition = aheadCount + 1;
        }

        string? protocolName = token.ProtocolId;
        if (!string.IsNullOrWhiteSpace(token.ProtocolId))
        {
            var proto = await _db.ScanProtocols.FindAsync(token.ProtocolId);
            if (proto != null && !string.IsNullOrWhiteSpace(proto.Name))
            {
                protocolName = proto.Name;
            }
        }
        if (string.IsNullOrWhiteSpace(protocolName) || protocolName == "Scan")
        {
            if (token.ModalityId?.ToLower().Contains("mam") == true) protocolName = "Bilateral Mammogram";
        }

        var statusStr = token.Status.ToString().ToLower();
        string estWait;
        
        // Fetch persistent break adjustment for this token (if any)
        // Handle case where TokenBreakAdjustments table may not exist in production database
        int breakAdjustmentMinutes = 0;
        if (token.Status == TokenStatus.Waiting || token.Status == TokenStatus.Called)
        {
            try
            {
                breakAdjustmentMinutes = await _db.TokenBreakAdjustments
                    .Where(adj => adj.TokenId == token.Id)
                    .SumAsync(adj => adj.AdjustmentMinutes);
            }
            catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "42P01" && 
                                                         (pgEx.MessageText?.Contains("token_break_adjustments") ?? false))
            {
                // PostgreSQL error 42P01: relation "token_break_adjustments" does not exist
                // Table not yet created in production database - skip break adjustments
                Console.WriteLine($"[WARNING] token_break_adjustments table not found. Break adjustments skipped for token {token.Id}");
                breakAdjustmentMinutes = 0;
            }
            // All other exceptions (connection failures, timeouts, permission errors, etc.) propagate normally
        }
        
        if (token.Status == TokenStatus.Scheduled)
        {
            estWait = "Scheduled";
        }
        else if (token.Status == TokenStatus.Called)
        {
            estWait = "Turn is now";
        }
        else if (token.Status == TokenStatus.Active)
        {
            estWait = "In progress";
        }
        else if (token.Status == TokenStatus.Completed)
        {
            estWait = "Completed";
        }
        else if (token.Status == TokenStatus.NoShow)
        {
            estWait = "—";
        }
        else
        {
            // Apply break adjustment to estimated wait time
            int baseWaitMinutes = aheadCount == 0 ? 7 : (aheadCount * 15);
            int totalWaitMinutes = baseWaitMinutes + breakAdjustmentMinutes;
            
            if (aheadCount == 0)
            {
                estWait = breakAdjustmentMinutes > 0 ? $"~{totalWaitMinutes} mins" : "~5 – 10 mins";
            }
            else
            {
                estWait = $"~{totalWaitMinutes} mins";
            }
        }

        var roomRaw = token.Room?.Name ?? token.RoomId?.Replace("room-", "").ToUpper() ?? "101";
        var roomDisplay = roomRaw.StartsWith("Room ") ? roomRaw.Substring(5) : roomRaw;

        string modalityDisplay = token.ModalityId?.ToLower() switch
        {
            "mammogram" or "mammography" or "mam" => "M-MAM",
            "ct" or "ct scan" => "M-CT",
            "mri" => "M-MRI",
            "ultrasound" or "usg" => "M-USG",
            "xray" or "x-ray" => "M-XRAY",
            _ => (token.Room?.Modality ?? token.ModalityId ?? "Radiology").ToUpper()
        };

        string machineDisplay = token.Machine?.Name ?? "Radiology Scanner";
        if (token.ModalityId?.ToLower().Contains("mam") == true || token.Room?.Modality.ToLower().Contains("mam") == true)
        {
            machineDisplay = "Hologic Mammography";
        }

        var dto = new PatientPortalTrackingDto
        {
            TokenId = token.Id,
            TokenNumber = token.TokenNumber,
            PatientName = token.Patient?.Name ?? "Patient",
            Uhid = token.Patient?.Uhid ?? "UHID-0000",
            Age = token.Patient?.Age,
            Gender = token.Patient?.Gender,
            Modality = modalityDisplay,
            RoomName = roomDisplay,
            MachineName = machineDisplay,
            Status = statusStr,
            QueuePosition = queuePosition,
            PatientsAhead = aheadCount,
            EstimatedWait = estWait,
            Priority = token.Priority.ToString(),
            Protocol = protocolName ?? "Radiology Scan",
            PatientSource = token.Patient?.PatientSource ?? "Outpatient (OP)",
            Mobility = token.Patient?.Mobility ?? "Ambulatory",
            DoctorName = token.Room?.Radiologist,
            ScheduledDate = token.ScheduledDate?.ToString("yyyy-MM-dd"),
            CreatedAt = token.CreatedAt.ToString("o"),
            TimeStarted = token.TimeStarted
        };

        return ApiResponse<PatientPortalTrackingDto>.Ok(dto);
    }
}
