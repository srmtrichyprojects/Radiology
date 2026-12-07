using Microsoft.EntityFrameworkCore;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class TokenService : ITokenService
{
    private readonly RadiologyDbContext _db;

    public TokenService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<List<TokenDto>>> GetAllTokensAsync(string? date = null, string? roomId = null, string? status = null)
    {
        var query = _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .AsNoTracking();

        if (!string.IsNullOrWhiteSpace(date))
        {
            query = query.Where(t => t.SequenceDate == date);
        }

        if (!string.IsNullOrWhiteSpace(roomId) && roomId != "all")
        {
            query = query.Where(t => t.RoomId == roomId);
        }

        if (!string.IsNullOrWhiteSpace(status) && status != "all")
        {
            // Parse status string to enum for PostgreSQL-compatible comparison
            // EF Core can translate enum comparison but not ToString().ToLower()
            var targetStatus = status.ToLower() switch
            {
                "pending" => TokenStatus.Pending,
                "waiting" => TokenStatus.Waiting,
                "called" => TokenStatus.Called,
                "active" => TokenStatus.Active,
                "completed" => TokenStatus.Completed,
                "noshow" or "no-show" => TokenStatus.NoShow,
                "scheduled" => TokenStatus.Scheduled,
                _ => (TokenStatus?)null
            };
            
            if (targetStatus.HasValue)
            {
                query = query.Where(t => t.Status == targetStatus.Value);
            }
            else
            {
                // Invalid status: return no matching tokens (preserves original behavior)
                query = query.Where(t => false);
            }
        }

        var tokens = await query.OrderByDescending(t => t.CreatedAt).ToListAsync();
        var dtos = tokens.Select(MapToDto).ToList();
        return ApiResponse<List<TokenDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TokenDto>> GetTokenByIdAsync(string id)
    {
        var token = await _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .FirstOrDefaultAsync(t => t.Id == id);

        if (token == null)
        {
            return ApiResponse<TokenDto>.Fail("Token not found.");
        }

        return ApiResponse<TokenDto>.Ok(MapToDto(token));
    }

    public async Task<ApiResponse<TokenDto>> GetTokenByNumberAsync(string tokenNumber)
    {
        var clean = tokenNumber.Trim().ToLower();
        var token = await _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .FirstOrDefaultAsync(t => t.TokenNumber.ToLower() == clean);

        if (token == null)
        {
            return ApiResponse<TokenDto>.Fail("Token not found.");
        }

        return ApiResponse<TokenDto>.Ok(MapToDto(token));
    }

    public async Task<ApiResponse<TokenDto>> GenerateTokenAsync(GenerateTokenRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.PatientName))
        {
            return ApiResponse<TokenDto>.Fail("Patient name is required.");
        }

        // 1. Resolve or create Patient
        Patient? patient = null;
        if (!string.IsNullOrWhiteSpace(request.Uhid))
        {
            patient = await _db.Patients.FirstOrDefaultAsync(p => p.Uhid.ToLower() == request.Uhid.Trim().ToLower());
        }

        if (patient == null)
        {
            var uhid = !string.IsNullOrWhiteSpace(request.Uhid)
                ? request.Uhid.Trim()
                : $"UHID-{DateTime.UtcNow.Year}-{new Random().Next(100, 999)}";

            patient = new Patient
            {
                Uhid = uhid,
                Name = request.PatientName.Trim(),
                Age = request.Age,
                Gender = request.Gender,
                Mobile = request.Mobile,
                Email = request.Email,
                PatientSource = string.IsNullOrWhiteSpace(request.PatientSource) ? "Outpatient (OP)" : request.PatientSource,
                Mobility = string.IsNullOrWhiteSpace(request.Mobility) ? "Ambulatory" : request.Mobility,
                ReferringDoctor = request.ReferringDoctor,
                ClinicalNotes = request.ClinicalNotes,
                CreatedAt = DateTime.UtcNow
            };
            _db.Patients.Add(patient);
            await _db.SaveChangesAsync();
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(request.PatientSource)) patient.PatientSource = request.PatientSource;
            if (!string.IsNullOrWhiteSpace(request.Mobility)) patient.Mobility = request.Mobility;
            await _db.SaveChangesAsync();
        }

        // 2. Resolve Room and Machine for Modality
        var modalityLower = request.ModalityId.Trim().ToLower();
        var matchedRoom = await _db.Rooms
            .FirstOrDefaultAsync(r => r.Modality.ToLower() == modalityLower ||
                                      (modalityLower.Contains("mam") && r.Modality.ToLower().Contains("mam")) ||
                                      (modalityLower.Contains("usg") && r.Modality.ToLower().Contains("ultrasound")) ||
                                      (modalityLower.Contains("xray") && r.Modality.ToLower().Contains("xray")));

        var matchedMachine = matchedRoom != null
            ? await _db.Machines.FirstOrDefaultAsync(m => m.AssignedRoomId == matchedRoom.Id || m.Room == matchedRoom.Id || m.Room == matchedRoom.Name)
            : await _db.Machines.FirstOrDefaultAsync(m => m.Modality.ToLower() == modalityLower);

        // 3. Resolve Protocol
        var protocol = await _db.ScanProtocols.FindAsync(request.ProtocolId);
        if (protocol == null && !string.IsNullOrWhiteSpace(request.ProtocolId))
        {
            var cleanProto = request.ProtocolId.Trim().ToLower();
            protocol = await _db.ScanProtocols.FirstOrDefaultAsync(p =>
                p.Id.ToLower() == cleanProto ||
                cleanProto.Contains(p.Id.ToLower()) ||
                p.Id.ToLower().Contains(cleanProto));
        }

        var durationVal = request.Duration ?? protocol?.Duration ?? 20;

        // **MANDATORY: Appointment Date Validation**
        if (string.IsNullOrWhiteSpace(request.ScheduledDate))
        {
            return ApiResponse<TokenDto>.Fail("Appointment date is required. Please select a valid appointment date.");
        }

        // **Backend Validation for Priority-Based Booking Windows**
        if (!DateTime.TryParse(request.ScheduledDate, out var appointmentDate))
        {
            return ApiResponse<TokenDto>.Fail("Invalid appointment date format.");
        }

        var today = DateTime.UtcNow.Date; // Date only, no time
        var appointmentDateOnly = appointmentDate.Date; // Date only, no time
        var diffTime = appointmentDate - DateTime.UtcNow;
        var diffHours = diffTime.TotalHours;
        var diffDays = (int)Math.Floor((appointmentDateOnly - today).TotalDays);

        var priority = ParsePriority(request.Priority);
        
        // Priority-based maximum booking window FROM NOW
        // Priority determines how far ahead appointments can be booked
        
        // Check if appointment is in the past
        if (appointmentDateOnly < today)
        {
            return ApiResponse<TokenDto>.Fail("Cannot book appointments in the past.");
        }
        
        switch (priority)
        {
            case PriorityLevel.P1: // Emergency: Can book within next 12 hours from now
                if (diffHours > 12)
                {
                    return ApiResponse<TokenDto>.Fail("P1 (Emergency) appointments can only be booked within the next 12 hours.");
                }
                break;

            case PriorityLevel.P2: // Urgent: Can book within next 48 hours from now
                if (diffHours > 48)
                {
                    return ApiResponse<TokenDto>.Fail("P2 (Urgent) appointments can only be booked within the next 48 hours.");
                }
                break;

            case PriorityLevel.P3: // Routine care: Can book up to 3 months ahead from now
            case PriorityLevel.P4: // Low priority: Can book up to 3 months ahead from now
                if (diffDays > 90)
                {
                    return ApiResponse<TokenDto>.Fail($"{priority} appointments can only be booked up to 3 months ahead.");
                }
                break;
        }

        // **Backend Validation for Machine Availability**
        if (matchedMachine != null)
        {
            // CRITICAL: Check actual machine status first (real-time availability)
            // Reload machine from database to get current status
            var currentMachine = await _db.Machines.FindAsync(matchedMachine.Id);
            if (currentMachine != null)
            {
                var machineStatus = currentMachine.Status?.ToLower() ?? "operational";
                
                // Block booking if machine is locked or under maintenance
                if (machineStatus == "locked")
                {
                    var machineName = currentMachine.Name ?? request.ModalityId;
                    return ApiResponse<TokenDto>.Fail($"Token booking is unavailable because the {machineName} machine is currently locked. Please select another available room or contact administration.");
                }
                
                if (machineStatus == "maintenance" || machineStatus == "under maintenance")
                {
                    var machineName = currentMachine.Name ?? request.ModalityId;
                    return ApiResponse<TokenDto>.Fail($"Token booking is unavailable because the {machineName} machine is currently under maintenance. Please select another available room or contact administration.");
                }
                
                // Allow booking for operational, active, available, or pending lock states
                // Pending lock means HOD requested but Admin hasn't approved yet - still operational
            }
            
            // Additional check: Validate scheduled lock requests for future appointments
            if (!string.IsNullOrWhiteSpace(request.ScheduledDate))
            {
                // Check if machine is locked on the appointment date
                // CRITICAL FIX: EF Core cannot translate DateTime.ToString() in LINQ
                // Use date-range comparison instead for PostgreSQL compatibility
                
                // Parse appointment date and calculate day boundaries
                if (!DateTime.TryParse(request.ScheduledDate, out var appointmentDateTime))
                {
                    return ApiResponse<TokenDto>.Fail("Invalid appointment date format.");
                }
                
                // Get date boundaries for the appointment day (00:00:00 to 23:59:59.999)
                var istTimeZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");

                var istStartOfDay = DateTime.SpecifyKind(
                    appointmentDateTime.Date,
                    DateTimeKind.Unspecified
                );

                var istEndOfDay = istStartOfDay.AddDays(1);

                var startOfDay = TimeZoneInfo.ConvertTimeToUtc(istStartOfDay, istTimeZone);
                var endOfDay = TimeZoneInfo.ConvertTimeToUtc(istEndOfDay, istTimeZone);
                
                // BE-01 Phase 1 Fix: Build machine ID aliases collection in memory
                // Supports database format (MCH-CT-01), display format (MAC-CT-1), and legacy format (mach-ct01)
                var machineAliases = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
                {
                    matchedMachine.Id,  // Database format: MCH-CT-01, MCH-XR-01, etc.
                };
                
                // Add display format alias: MCH-CT-01 → MAC-CT-1
                var displayIdMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
                {
                    { "MCH-CT-01", "MAC-CT-1" },
                    { "MCH-MAM-01", "MAC-MAM-1" },
                    { "MCH-MRI-01", "MAC-MRI-1" },
                    { "MCH-USG-01", "MAC-USG-1" },
                    { "MCH-XR-01", "MAC-XR-1" },
                };
                if (displayIdMap.TryGetValue(matchedMachine.Id, out var displayId))
                {
                    machineAliases.Add(displayId);
                }
                
                // Add legacy format alias: MCH-XR-01 → mach-xray01, MCH-CT-01 → mach-ct01
                var legacyIdMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
                {
                    { "MCH-CT-01", "mach-ct01" },
                    { "MCH-MAM-01", "mach-mam01" },
                    { "MCH-MRI-01", "mach-mri01" },
                    { "MCH-USG-01", "mach-usg01" },
                    { "MCH-XR-01", "mach-xray01" },
                };
                if (legacyIdMap.TryGetValue(matchedMachine.Id, out var legacyId))
                {
                    machineAliases.Add(legacyId);
                }
                
                // Query approved machine lock requests for this machine and date range
                // Case-insensitive status comparison and multi-format machine ID support
                // LIMITATION: RequestedDate stores request creation time, not intended lock date
                // This query only detects same-day locks, not future-scheduled locks (requires ScheduledLockDate field in future release)
                var isLocked = await _db.Set<MachineLockRequest>()
                    .AnyAsync(mlr => 
                        machineAliases.Contains(mlr.MachineId) &&
                        mlr.Status.ToLower() == "approved" &&
                        mlr.RequestedDate >= startOfDay &&
                        mlr.RequestedDate < endOfDay);

                if (isLocked)
                {
                    var modalityName = matchedMachine.Name ?? request.ModalityId;
                    var appointmentDateStr = startOfDay.ToString("yyyy-MM-dd");
                    return ApiResponse<TokenDto>.Fail($"The {modalityName} machine is not available on {appointmentDateStr}. Please select another date.");
                }
            }
        }

        // 4. Generate Token Number (e.g. MAM-003, CT-001)
        string prefix = modalityLower switch
        {
            "mammogram" or "mammography" or "mam" => "MAM",
            "ct" or "ct scan" or "ctscan" => "CT",
            "mri" => "MRI",
            "ultrasound" or "usg" => "USG",
            "xray" or "x-ray" => "XR",
            _ => (request.ModalityId.Length >= 3 ? request.ModalityId.Substring(0, 3) : request.ModalityId).ToUpper()
        };

        var now = DateTime.UtcNow;
        var todayStr = now.ToString("yyyy-MM-dd");
        var existingCount = await _db.Tokens
            .CountAsync(t => t.TokenNumber.StartsWith(prefix + "-") && t.SequenceDate == todayStr);

        int nextSeq = existingCount + 1;
        var tokenNum = $"{prefix}-{nextSeq:D3}";
        while (await _db.Tokens.AnyAsync(t => t.TokenNumber == tokenNum))
        {
            nextSeq++;
            tokenNum = $"{prefix}-{nextSeq:D3}";
        }
        
        // Determine status based on appointment date, not priority
        var isFutureAppointment = !string.IsNullOrWhiteSpace(request.ScheduledDate) && 
                                  string.Compare(request.ScheduledDate, todayStr, StringComparison.Ordinal) > 0;
        var status = isFutureAppointment ? TokenStatus.Scheduled : TokenStatus.Waiting;

        DateTime? scheduledDateVal = null;
        if (!string.IsNullOrWhiteSpace(request.ScheduledDate) && DateTime.TryParse(request.ScheduledDate, out var parsedSched))
        {
            scheduledDateVal = DateTime.SpecifyKind(parsedSched, DateTimeKind.Utc);
        }

        var token = new Token
        {
            Id = $"tok-{Guid.NewGuid():N}".Substring(0, 8),
            TokenNumber = tokenNum,
            PatientId = patient.Id,
            RoomId = matchedRoom?.Id,
            MachineId = matchedMachine?.Id,
            ModalityId = request.ModalityId,
            ProtocolId = request.ProtocolId,
            DoctorId = matchedRoom?.Radiologist ?? "DOC001",
            Priority = ParsePriority(request.Priority),
            Status = status,
            EstimatedWait = isFutureAppointment ? "Scheduled" : $"{durationVal} min",
            ScheduledDate = scheduledDateVal,
            SequenceDate = now.ToString("yyyy-MM-dd"),
            CreatedAt = now
        };

        _db.Tokens.Add(token);
        await _db.SaveChangesAsync();

        // Load navigations
        token.Patient = patient;
        token.Room = matchedRoom;
        token.Machine = matchedMachine;

        return ApiResponse<TokenDto>.Ok(MapToDto(token, protocol), "Token generated successfully.");
    }

    public async Task<ApiResponse<List<TokenDto>>> GetScheduledTokensAsync(string? date = null)
    {
        var query = _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .Where(t => t.Status == TokenStatus.Scheduled);

        if (!string.IsNullOrWhiteSpace(date))
        {
            // Filter by ScheduledDate if provided
            if (DateTime.TryParse(date, out var parsedDate))
            {
                // Treat incoming date as IST calendar date and convert to UTC boundaries
                // This matches the approach in GenerateTokenAsync() for consistency
                var istTimeZone = TimeZoneInfo.FindSystemTimeZoneById("India Standard Time");
                var istStartOfDay = DateTime.SpecifyKind(parsedDate.Date, DateTimeKind.Unspecified);
                var istEndOfDay = istStartOfDay.AddDays(1);
                var startOfDay = TimeZoneInfo.ConvertTimeToUtc(istStartOfDay, istTimeZone);
                var endOfDay = TimeZoneInfo.ConvertTimeToUtc(istEndOfDay, istTimeZone);
                
                query = query.Where(t => t.ScheduledDate.HasValue && 
                                        t.ScheduledDate.Value >= startOfDay && 
                                        t.ScheduledDate.Value < endOfDay);
            }
            else
            {
                // Fallback to SequenceDate format "yyyy-MM-dd"
                query = query.Where(t => t.SequenceDate == date);
            }
        }

        var tokens = await query.OrderBy(t => t.ScheduledDate ?? t.CreatedAt).ToListAsync();
        
        // Load protocols for each token
        var protocolIds = tokens.Where(t => !string.IsNullOrEmpty(t.ProtocolId)).Select(t => t.ProtocolId).Distinct().ToList();
        var protocols = await _db.ScanProtocols.Where(p => protocolIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p);
        
        var dtos = tokens.Select(t => {
            var protocol = !string.IsNullOrEmpty(t.ProtocolId) && protocols.ContainsKey(t.ProtocolId) 
                ? protocols[t.ProtocolId] 
                : null;
            return MapToDto(t, protocol);
        }).ToList();
        
        return ApiResponse<List<TokenDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<TokenDto>> CheckInScheduledTokenAsync(string tokenId)
    {
        var token = await _db.Tokens
            .Include(t => t.Patient)
            .Include(t => t.Room)
            .Include(t => t.Machine)
            .FirstOrDefaultAsync(t => t.Id == tokenId);

        if (token == null)
        {
            return ApiResponse<TokenDto>.Fail("Token not found.");
        }

        // Database-level atomic conditional update using string status values
        // Status column uses HasConversion to store enum as lowercase string
        var affectedRows = await _db.Database.ExecuteSqlRawAsync(
            @"UPDATE tokens 
              SET ""Status"" = {0}, ""UpdatedAt"" = {1} 
              WHERE ""Id"" = {2} AND ""Status"" = {3}",
            "waiting",           // Status enum stored as lowercase string
            DateTime.UtcNow,
            tokenId,
            "scheduled"          // Status enum stored as lowercase string
        );

        if (affectedRows > 0)
        {
            // Successfully transitioned from Scheduled to Waiting
            // Reload the token to get updated status
            await _db.Entry(token).ReloadAsync();
        }
        else
        {
            // Token was already activated (possibly by background service)
            // Reload to get current state
            await _db.Entry(token).ReloadAsync();
        }

        return ApiResponse<TokenDto>.Ok(MapToDto(token), "Appointment checked in successfully.");
    }

    public static TokenDto MapToDto(Token t) => MapToDto(t, null);

    public static TokenDto MapToDto(Token t, ScanProtocol? protocol)
    {
        int? durMinutes = null;
        if (!string.IsNullOrEmpty(t.EstimatedWait) && t.EstimatedWait != "Scheduled")
        {
            var match = System.Text.RegularExpressions.Regex.Match(t.EstimatedWait, @"\d+");
            if (match.Success && int.TryParse(match.Value, out var parsed))
            {
                durMinutes = parsed;
            }
        }
        if (durMinutes == null)
        {
            durMinutes = protocol?.Duration;
        }
        var effectiveDuration = durMinutes ?? 20;

        return new TokenDto
        {
            Id = t.Id,
            TokenNumber = t.TokenNumber,
            PatientId = t.PatientId,
            RoomId = t.RoomId,
            MachineId = t.MachineId,
            ModalityId = t.ModalityId,
            ProtocolId = t.ProtocolId,
            DoctorId = t.DoctorId,
            DoctorName = t.Room?.Radiologist,
            Priority = t.Priority.ToString(),
            Status = t.Status.ToString().ToLower(),
            TimeStarted = t.TimeStarted,
            EstimatedWait = t.EstimatedWait,
            EstimatedDuration = $"{effectiveDuration}m",
            CreatedAt = t.CreatedAt.ToString("o"),
            ScheduledDate = t.ScheduledDate?.ToString("yyyy-MM-dd"),
            SequenceDate = t.SequenceDate,
            QueueEnteredAt = t.CreatedAt.ToString("o"),
            Patient = t.Patient != null ? new PatientDto
            {
                Id = t.Patient.Id,
                Uhid = t.Patient.Uhid,
                Name = t.Patient.Name,
                Age = t.Patient.Age,
                Gender = t.Patient.Gender,
                Mobile = t.Patient.Mobile,
                Email = t.Patient.Email
            } : null,
            Room = t.Room != null ? new RoomDto
            {
                Id = t.Room.Id,
                Name = t.Room.Name,
                Modality = t.Room.Modality,
                Status = t.Room.Status,
                Radiologist = t.Room.Radiologist
            } : null,
            Machine = t.Machine != null ? new MachineDto
            {
                Id = t.Machine.Id,
                Name = t.Machine.Name,
                Modality = t.Machine.Modality,
                Room = t.Machine.Room,
                Status = t.Machine.Status
            } : null,
            Protocol = !string.IsNullOrEmpty(t.ProtocolId) ? new ProtocolDto
            {
                Id = t.ProtocolId,
                Name = protocol?.Name ?? t.ProtocolId,
                Duration = protocol?.Duration ?? effectiveDuration,
                ModalityId = t.ModalityId ?? "ct",
                ProtocolCode = t.ProtocolId
            } : null
        };
    }

    private static PriorityLevel ParsePriority(string? p)
    {
        return p?.ToUpper() switch
        {
            "P1" => PriorityLevel.P1,
            "P2" => PriorityLevel.P2,
            "P3" => PriorityLevel.P3,
            "P4" => PriorityLevel.P4,
            _ => PriorityLevel.P3
        };
    }
}

public class QueueService : IQueueService
{
    private readonly RadiologyDbContext _db;
    private readonly ITokenService _tokenService;

    public QueueService(RadiologyDbContext db, ITokenService tokenService)
    {
        _db = db;
        _tokenService = tokenService;
    }

    public async Task<ApiResponse<List<TokenDto>>> CallPatientAsync(CallPatientDto dto)
    {
        // Reset any other 'called' token in this room back to 'waiting'
        var otherCalled = await _db.Tokens
            .Where(t => t.RoomId == dto.RoomId && t.Status == TokenStatus.Called && t.Id != dto.TokenId)
            .ToListAsync();

        foreach (var t in otherCalled)
        {
            t.Status = TokenStatus.Waiting;
        }

        var target = await _db.Tokens.FindAsync(dto.TokenId);
        if (target != null)
        {
            target.Status = TokenStatus.Called;
            target.RoomId = dto.RoomId;
            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = target.TokenNumber,
                RoomId = dto.RoomId,
                Action = "Patient Called",
                PerformedBy = "Radiology Staff",
                Timestamp = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync();
        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> StartScanAsync(string tokenId)
    {
        var token = await _db.Tokens.FindAsync(tokenId);
        if (token != null)
        {
            token.Status = TokenStatus.Active;
            token.TimeStarted = DateTime.UtcNow.ToString("HH:mm");
            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = token.TokenNumber,
                RoomId = token.RoomId,
                Action = "Scan Started",
                PerformedBy = "Radiologist",
                Timestamp = DateTime.UtcNow
            });
            await _db.SaveChangesAsync();
        }

        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> CompleteScanAsync(string tokenId, int? userId = null)
    {
        var completionTime = DateTime.UtcNow;
        var token = await _db.Tokens.FindAsync(tokenId);
        if (token != null)
        {
            token.Status = TokenStatus.Completed;
            token.UpdatedAt = completionTime;
            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = token.TokenNumber,
                RoomId = token.RoomId,
                Action = "Scan Completed",
                PerformedBy = "Radiologist",
                Timestamp = completionTime
            });
            
            // Increment PatientsScanned count in today's WorkLog for the radiologist who completed this scan
            if (userId.HasValue)
            {
                var todayDate = completionTime.ToString("yyyy-MM-dd");
                var todayWorkLog = await _db.WorkLogs
                    .Where(w => w.UserId == userId.Value && 
                                w.Date == todayDate && 
                                w.LogoutTime == null) // Active session
                    .OrderByDescending(w => w.CreatedAt)
                    .FirstOrDefaultAsync();
                
                if (todayWorkLog != null)
                {
                    todayWorkLog.PatientsScanned = (todayWorkLog.PatientsScanned ?? 0) + 1;
                    todayWorkLog.UpdatedAt = completionTime;
                }
            }
            
            await _db.SaveChangesAsync();
        }

        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> MarkNoShowAsync(string tokenId)
    {
        var token = await _db.Tokens.FindAsync(tokenId);
        if (token != null)
        {
            token.Status = TokenStatus.NoShow;
            token.UpdatedAt = DateTime.UtcNow;
            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = token.TokenNumber,
                RoomId = token.RoomId,
                Action = "Marked No-Show",
                PerformedBy = "Radiology Staff",
                Timestamp = DateTime.UtcNow
            });
            await _db.SaveChangesAsync();
        }

        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> SetPriorityAsync(UpdatePriorityDto dto, string? changedBy)
    {
        var token = await _db.Tokens.FindAsync(dto.TokenId);
        if (token != null)
        {
            var oldPrio = token.Priority;
            var newPrio = dto.Priority.ToUpper() switch
            {
                "P1" => PriorityLevel.P1,
                "P2" => PriorityLevel.P2,
                "P3" => PriorityLevel.P3,
                "P4" => PriorityLevel.P4,
                _ => PriorityLevel.P3
            };

            token.Priority = newPrio;
            token.UpdatedAt = DateTime.UtcNow;

            _db.PriorityChanges.Add(new PriorityChange
            {
                TokenId = token.Id,
                FromPriority = oldPrio.ToString(),
                ToPriority = newPrio.ToString(),
                Reason = dto.Reason ?? "Priority updated via Queue Control",
                ChangedBy = changedBy ?? "Staff",
                ChangedAt = DateTime.UtcNow
            });

            await _db.SaveChangesAsync();
        }

        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> TransferQueueAsync(TransferQueueDto dto, string? changedBy)
    {
        var targetTokens = await _db.Tokens
            .Where(t => dto.TokenIds.Contains(t.Id))
            .ToListAsync();

        var newMachine = await _db.Machines.FirstOrDefaultAsync(m => m.AssignedRoomId == dto.DestinationRoomId || m.Room == dto.DestinationRoomId);

        foreach (var t in targetTokens)
        {
            var prevRoom = t.RoomId;
            t.RoomId = dto.DestinationRoomId;
            if (newMachine != null) t.MachineId = newMachine.Id;

            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = t.TokenNumber,
                RoomId = dto.DestinationRoomId,
                Action = $"Transferred from {prevRoom} to {dto.DestinationRoomId}",
                PerformedBy = changedBy ?? "Queue Control Staff",
                Timestamp = DateTime.UtcNow
            });
        }

        await _db.SaveChangesAsync();
        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> SwapRoomAsync(SwapRoomDto dto)
    {
        var token = await _db.Tokens.FindAsync(dto.TokenId);
        if (token != null)
        {
            var newMachine = await _db.Machines.FirstOrDefaultAsync(m => m.AssignedRoomId == dto.NewRoomId || m.Room == dto.NewRoomId);
            token.RoomId = dto.NewRoomId;
            if (newMachine != null) token.MachineId = newMachine.Id;
            token.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }

        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<List<TokenDto>>> EmergencySwapAsync(EmergencySwapDto dto)
    {
        // Revert any active token in room to waiting
        var activeInRoom = await _db.Tokens
            .Where(t => t.RoomId == dto.RoomId && t.Status == TokenStatus.Active)
            .ToListAsync();

        foreach (var t in activeInRoom)
        {
            t.Status = TokenStatus.Waiting;
            t.TimeStarted = null;
        }

        var emergencyToken = await _db.Tokens.FindAsync(dto.EmergencyTokenId);
        if (emergencyToken != null)
        {
            emergencyToken.RoomId = dto.RoomId;
            emergencyToken.Priority = PriorityLevel.P1;
            emergencyToken.Status = TokenStatus.Called;
        }

        await _db.SaveChangesAsync();
        return await _tokenService.GetAllTokensAsync();
    }

    public async Task<ApiResponse<string>> ResetStaleTokenAsync(string tokenId)
    {
        var token = await _db.Tokens.FindAsync(tokenId);
        if (token == null)
        {
            return ApiResponse<string>.Fail("Token not found.");
        }

        // Reset to waiting only if status is 'active' but time_started is null/empty
        if (token.Status == TokenStatus.Active && string.IsNullOrWhiteSpace(token.TimeStarted))
        {
            token.Status = TokenStatus.Waiting;
            token.TimeStarted = null;
            
            _db.QueueHistories.Add(new QueueHistory
            {
                TokenNumber = token.TokenNumber,
                RoomId = token.RoomId,
                Action = "Reset Stale Active Token",
                PerformedBy = "System Auto-Recovery",
                Timestamp = DateTime.UtcNow
            });
            
            await _db.SaveChangesAsync();
            return ApiResponse<string>.Ok($"Token {token.TokenNumber} reset from stale active to waiting status.");
        }

        return ApiResponse<string>.Ok($"Token {token.TokenNumber} does not require reset (status: {token.Status}, time_started: {token.TimeStarted}).");
    }
}
