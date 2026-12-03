using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;
using System.Security.Claims;

namespace Radiology.Infrastructure.Services;

public class ConsultationService : IConsultationService
{
    private readonly RadiologyDbContext _db;
    private readonly ILogger<ConsultationService> _logger;

    public ConsultationService(RadiologyDbContext db, ILogger<ConsultationService> logger)
    {
        _db = db;
        _logger = logger;
    }

    // ===== LEGACY METHODS =====
    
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

    // ===== PHASE 2 METHODS =====

    public async Task<ApiResponse<DutyCoverStaffResponseDto>> GetDutyCoverStaffAsync(string category, int excludeUserId)
    {
        try
        {
            // Map category string to UserRole enum
            if (!Enum.TryParse<UserRole>(category, true, out var roleEnum))
            {
                return ApiResponse<DutyCoverStaffResponseDto>.Fail("Invalid staff category.");
            }

            // Get all staff in this category
            var staff = await _db.Users
                .Where(u => u.Role == roleEnum && u.Id != excludeUserId && u.IsActive)
                .Select(u => new
                {
                    u.Id,
                    u.EmployeeId,
                    u.Name,
                    u.Role
                })
                .ToListAsync();

            // Check availability for each staff member
            var staffDtos = new List<AvailableStaffDto>();

            foreach (var person in staff)
            {
                var availability = await CheckUserAvailabilityAsync(person.Id);
                
                staffDtos.Add(new AvailableStaffDto
                {
                    UserId = person.Id,
                    EmployeeId = person.EmployeeId,
                    FullName = person.Name,
                    Role = person.Role.ToString(),
                    IsAvailable = availability.IsAvailable,
                    UnavailableReason = availability.Reason
                });
            }

            return ApiResponse<DutyCoverStaffResponseDto>.Ok(new DutyCoverStaffResponseDto
            {
                AvailableStaff = staffDtos
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetDutyCoverStaffAsync");
            return ApiResponse<DutyCoverStaffResponseDto>.Fail("Failed to retrieve duty-cover staff.");
        }
    }

    public async Task<ApiResponse<string>> SendExpertDiscussionRequestAsync(SendDiscussionRequestDto dto)
    {
        try
        {
            // Validation
            if (dto.RequestedDurationMinutes < 1)
            {
                return ApiResponse<string>.Fail("Discussion duration must be a positive number.");
            }

            if (dto.DutyCoverPersonId <= 0)
            {
                return ApiResponse<string>.Fail("Duty-cover person is required.");
            }

            if (string.IsNullOrWhiteSpace(dto.Notes))
            {
                return ApiResponse<string>.Fail("Clinical notes are required and cannot be empty.");
            }

            // Parse user IDs
            if (!int.TryParse(dto.FromDoctorId, out var fromDoctorIdInt))
            {
                return ApiResponse<string>.Fail("Invalid requesting doctor ID.");
            }

            if (!int.TryParse(dto.ToDoctorId, out var toDoctorIdInt))
            {
                return ApiResponse<string>.Fail("Invalid consulting doctor ID.");
            }

            // Validate duty-cover person is not same as requester or consultant
            if (dto.DutyCoverPersonId == fromDoctorIdInt)
            {
                return ApiResponse<string>.Fail("Duty-cover person cannot be the same as requesting doctor.");
            }

            if (dto.DutyCoverPersonId == toDoctorIdInt)
            {
                return ApiResponse<string>.Fail("Duty-cover person cannot be the same as consulting doctor.");
            }

            // Verify duty-cover category matches user role
            var dutyCoverPerson = await _db.Users.FindAsync(dto.DutyCoverPersonId);
            if (dutyCoverPerson == null)
            {
                return ApiResponse<string>.Fail("Duty-cover person not found.");
            }

            if (dutyCoverPerson.Role.ToString() != dto.DutyCoverCategory)
            {
                return ApiResponse<string>.Fail($"Selected person is not a {dto.DutyCoverCategory}.");
            }

            // Check availability (advisory check - race conditions handled at /start)
            var fromAvailability = await CheckUserAvailabilityAsync(fromDoctorIdInt);
            if (!fromAvailability.IsAvailable)
            {
                return ApiResponse<string>.Fail($"Requesting doctor is not available: {fromAvailability.Reason}");
            }

            var toAvailability = await CheckUserAvailabilityAsync(toDoctorIdInt);
            if (!toAvailability.IsAvailable)
            {
                return ApiResponse<string>.Fail($"Consulting doctor is not available: {toAvailability.Reason}");
            }

            var dutyAvailability = await CheckUserAvailabilityAsync(dto.DutyCoverPersonId);
            if (!dutyAvailability.IsAvailable)
            {
                return ApiResponse<string>.Fail($"Duty-cover person is not available: {dutyAvailability.Reason}");
            }

            // Create consultation request
            var requestId = $"req-{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}";
            
            var request = new ConsultationRequest
            {
                Id = requestId,
                Type = "expert_discussion",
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
                Notes = dto.Notes ?? string.Empty,
                Status = DiscussionStatus.Pending,
                RequestedDurationMinutes = dto.RequestedDurationMinutes,
                DutyCoverPersonId = dto.DutyCoverPersonId,
                DutyCoverCategory = dto.DutyCoverCategory,
                CreatedAt = DateTime.UtcNow
            };

            _db.ConsultationRequests.Add(request);
            
            // Create Audit Log entry for Expert Discussion Request
            _db.AuditLogs.Add(new AuditLog
            {
                UserId = fromDoctorIdInt,
                Action = "Expert Consultation",
                EntityName = "Token",
                EntityId = dto.TokenNumber,
                NewValues = $"Consultation requested with {dto.ToDoctorName} for case {dto.TokenNumber}. Notes: {dto.Notes}",
                Timestamp = DateTime.UtcNow
            });
            
            await _db.SaveChangesAsync();

            _logger.LogInformation("Created consultation request {RequestId} from {From} to {To} with duty-cover {DutyCover}",
                requestId, dto.FromDoctorId, dto.ToDoctorId, dto.DutyCoverPersonId);

            return ApiResponse<string>.Ok(requestId, "Consultation request sent successfully.");
        }
        catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
        {
            _logger.LogWarning(pgEx, "Unique constraint violation in SendExpertDiscussionRequestAsync");
            return ApiResponse<string>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in SendExpertDiscussionRequestAsync");
            return ApiResponse<string>.Fail("Failed to send consultation request.");
        }
    }

    public async Task<ApiResponse<DiscussionTimingDto>> StartDiscussionAsync(string requestId, ClaimsPrincipal currentUser)
    {
        // Extract user ID from claims
        if (!int.TryParse(currentUser.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
        {
            return ApiResponse<DiscussionTimingDto>.Fail("User not authenticated.");
        }

        await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);

        try
        {
            var request = await _db.ConsultationRequests.FindAsync(requestId);
            if (request == null)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Request not found.");
            }

            // Authorization: only consulting doctor can start
            if (!int.TryParse(request.ToDoctorId, out var toDoctorIdInt) || toDoctorIdInt != userId)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Only the consulting doctor can start this discussion.");
            }

            // Status validation
            if (request.Status != DiscussionStatus.Accepted)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Discussion must be in Accepted status to start.");
            }

            // Parse all user IDs
            if (!int.TryParse(request.FromDoctorId, out var fromDoctorIdInt))
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Invalid requesting doctor ID.");
            }

            if (!request.DutyCoverPersonId.HasValue)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Duty-cover person is required.");
            }

            // Check cross-role availability before acquiring assignments
            var requestingDoctorBusy = await _db.ActiveDiscussionAssignments
                .AnyAsync(a => a.UserId == fromDoctorIdInt);
            if (requestingDoctorBusy)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Requesting doctor is currently in another discussion.");
            }

            var consultingDoctorBusy = await _db.ActiveDiscussionAssignments
                .AnyAsync(a => a.UserId == userId);
            if (consultingDoctorBusy)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("You already have an active discussion.");
            }

            var dutyCoverBusy = await _db.ActiveDiscussionAssignments
                .AnyAsync(a => a.UserId == request.DutyCoverPersonId.Value);
            if (dutyCoverBusy)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Duty-cover person is currently in another discussion.");
            }

            var now = DateTime.UtcNow;

            // Update discussion status and timing
            request.Status = DiscussionStatus.InConsultation;
            request.StartedAt = now;
            request.UpdatedAt = now;

            // Create 3 assignments atomically
            var assignments = new[]
            {
                new ActiveDiscussionAssignment 
                { 
                    ConsultationRequestId = request.Id, 
                    UserId = fromDoctorIdInt, 
                    Role = "requesting_doctor",
                    AssignedAt = now
                },
                new ActiveDiscussionAssignment 
                { 
                    ConsultationRequestId = request.Id, 
                    UserId = toDoctorIdInt, 
                    Role = "consulting_doctor",
                    AssignedAt = now
                },
                new ActiveDiscussionAssignment 
                { 
                    ConsultationRequestId = request.Id, 
                    UserId = request.DutyCoverPersonId.Value, 
                    Role = "duty_cover_person",
                    AssignedAt = now
                }
            };

            _db.ActiveDiscussionAssignments.AddRange(assignments);

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            var expectedEnd = now.AddMinutes(request.RequestedDurationMinutes ?? 30);

            _logger.LogInformation("Started discussion {RequestId}, users {Users} assigned",
                requestId, string.Join(",", new[] { fromDoctorIdInt, toDoctorIdInt, request.DutyCoverPersonId.Value }));

            return ApiResponse<DiscussionTimingDto>.Ok(new DiscussionTimingDto
            {
                RequestId = requestId,
                Status = "in_consultation",
                StartedAt = now,
                ExpectedEndAt = expectedEnd,
                RequestedDurationMinutes = request.RequestedDurationMinutes ?? 30,
                ActualDurationMinutes = 0,
                ElapsedMinutes = 0,
                MinutesRemaining = (int)(expectedEnd - now).TotalMinutes
            });
        }
        catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "40001")
        {
            await transaction.RollbackAsync();
            _logger.LogWarning(pgEx, "Serialization failure in StartDiscussionAsync for request {RequestId}", requestId);
            return ApiResponse<DiscussionTimingDto>.Fail("A conflicting operation occurred. Please try again.");
        }
        catch (Npgsql.PostgresException pgEx) when (pgEx.SqlState == "23505")
        {
            await transaction.RollbackAsync();
            
            var constraintName = pgEx.ConstraintName ?? "";
            if (constraintName.Equals("uq_activediscussionassignments_userid", StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning(pgEx, "Unique constraint violation on user_id in StartDiscussionAsync for request {RequestId}", requestId);
                return ApiResponse<DiscussionTimingDto>.Fail("One of the selected persons became unavailable. Please refresh and try again.");
            }
            
            _logger.LogError(pgEx, "Unexpected unique constraint violation in StartDiscussionAsync: {ConstraintName}", constraintName);
            return ApiResponse<DiscussionTimingDto>.Fail("A database constraint was violated. Please contact support.");
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Unexpected error in StartDiscussionAsync for request {RequestId}", requestId);
            return ApiResponse<DiscussionTimingDto>.Fail("Failed to start discussion.");
        }
    }

    public async Task<ApiResponse<DiscussionTimingDto>> EndDiscussionAsync(string requestId, ClaimsPrincipal currentUser)
    {
        // Extract user ID from claims
        if (!int.TryParse(currentUser.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
        {
            return ApiResponse<DiscussionTimingDto>.Fail("User not authenticated.");
        }

        await using var transaction = await _db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);

        try
        {
            var request = await _db.ConsultationRequests.FindAsync(requestId);
            if (request == null)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Request not found.");
            }

            // Authorization check using server-side user ID
            if (!int.TryParse(request.ToDoctorId, out var toDoctorIdInt))
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Invalid consulting doctor ID.");
            }

            bool isConsultingDoctor = toDoctorIdInt == userId;
            bool isDutyCoverPerson = request.DutyCoverPersonId == userId;

            if (!isConsultingDoctor && !isDutyCoverPerson)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("You are not authorized to end this discussion.");
            }

            if (!request.StartedAt.HasValue)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Discussion start time not found.");
            }

            var now = DateTime.UtcNow;

            // Conditional database update ensures only one request succeeds
            var affectedRows = await _db.ConsultationRequests
                .Where(r => 
                    r.Id == requestId && 
                    r.Status == DiscussionStatus.InConsultation)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(r => r.Status, DiscussionStatus.Completed)
                    .SetProperty(r => r.EndedAt, now)
                    .SetProperty(r => r.UpdatedAt, now));

            if (affectedRows == 0)
            {
                await transaction.RollbackAsync();
                return ApiResponse<DiscussionTimingDto>.Fail("Discussion has already been ended.");
            }

            // Delete assignments only after successful status update
            await _db.ActiveDiscussionAssignments
                .Where(a => a.ConsultationRequestId == requestId)
                .ExecuteDeleteAsync();

            await transaction.CommitAsync();

            var actualDuration = (int)(now - request.StartedAt.Value).TotalMinutes;

            _logger.LogInformation("Ended discussion {RequestId} by user {UserId}, duration {Duration} minutes",
                requestId, userId, actualDuration);

            return ApiResponse<DiscussionTimingDto>.Ok(new DiscussionTimingDto
            {
                RequestId = requestId,
                Status = "completed",
                StartedAt = request.StartedAt.Value,
                EndedAt = now,
                RequestedDurationMinutes = request.RequestedDurationMinutes ?? 30,
                ActualDurationMinutes = actualDuration,
                MinutesRemaining = 0
            });
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Error ending discussion {RequestId}", requestId);
            return ApiResponse<DiscussionTimingDto>.Fail("Failed to end discussion.");
        }
    }

    public async Task<ApiResponse<ActiveDiscussionResponseDto>> GetActiveDiscussionAsync(ClaimsPrincipal currentUser)
    {
        try
        {
            // Derive userId from server-side claims (security-critical)
            var userIdClaim = currentUser.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim) || !int.TryParse(userIdClaim, out int userId))
            {
                _logger.LogWarning("Invalid user ID claim in GetActiveDiscussionAsync");
                return ApiResponse<ActiveDiscussionResponseDto>.Fail("Invalid user authentication.");
            }

            // Query active_discussion_assignments table for cross-role check
            var activeAssignment = await _db.ActiveDiscussionAssignments
                .Where(a => a.UserId == userId)
                .Include(a => a.ConsultationRequest)
                .FirstOrDefaultAsync();

            if (activeAssignment == null)
            {
                return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto
                {
                    HasActiveDiscussion = false
                });
            }

            var discussion = activeAssignment.ConsultationRequest;

            if (!discussion.StartedAt.HasValue)
            {
                return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto
                {
                    HasActiveDiscussion = false
                });
            }

            var now = DateTime.UtcNow;
            var expectedEnd = discussion.StartedAt.Value.AddMinutes(discussion.RequestedDurationMinutes ?? 30);
            var elapsedMinutes = (int)(now - discussion.StartedAt.Value).TotalMinutes;
            var remainingMinutes = Math.Max(0, (int)(expectedEnd - now).TotalMinutes);

            return ApiResponse<ActiveDiscussionResponseDto>.Ok(new ActiveDiscussionResponseDto
            {
                HasActiveDiscussion = true,
                ActiveDiscussion = new ActiveDiscussionDto
                {
                    RequestId = discussion.Id,
                    PatientName = discussion.PatientName,
                    TokenNumber = discussion.TokenNumber,
                    Role = activeAssignment.Role,
                    StartedAt = discussion.StartedAt.Value,
                    ExpectedEndAt = expectedEnd,
                    RequestedDurationMinutes = discussion.RequestedDurationMinutes ?? 30,
                    ElapsedMinutes = elapsedMinutes,
                    MinutesRemaining = remainingMinutes
                }
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error in GetActiveDiscussionAsync");
            return ApiResponse<ActiveDiscussionResponseDto>.Fail("Failed to retrieve active discussion.");
        }
    }

    // ===== PRIVATE HELPER METHODS =====

    private async Task<(bool IsAvailable, string? Reason)> CheckUserAvailabilityAsync(int userId)
    {
        // Check if user is on PERSONAL bio break (exclude room-level Bio Break records)
        var onBreak = await _db.BreakLogs
            .Where(b => b.UserId == userId && 
                        b.BreakEnd == null &&
                        (b.Reason == null || !b.Reason.StartsWith("BioBreak")))
            .AnyAsync();

        if (onBreak)
        {
            return (false, "Currently on bio break");
        }

        // Check if user is in an active discussion (any role)
        var inDiscussion = await _db.ActiveDiscussionAssignments
            .Where(a => a.UserId == userId)
            .Include(a => a.ConsultationRequest)
            .FirstOrDefaultAsync();

        if (inDiscussion != null)
        {
            var request = inDiscussion.ConsultationRequest;
            var expectedEnd = request.StartedAt?.AddMinutes(request.RequestedDurationMinutes ?? 30);
            var endTimeStr = expectedEnd?.ToString("HH:mm") ?? "unknown";
            
            return (false, $"Currently in discussion (expected end: {endTimeStr} UTC)");
        }

        return (true, null);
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

        var list = await query.OrderByDescending(w => w.CreatedAt).ToListAsync();
        var now = DateTime.UtcNow;
        
        var dtos = list.Select(w =>
        {
            var logoutTimeStr = w.LogoutTime ?? "Active";
            var workingMinutes = 0;
            
            // Calculate working hours
            if (w.TotalHours.HasValue)
            {
                // User has logged out, use stored TotalHours
                workingMinutes = (int)(w.TotalHours.Value * 60);
            }
            else if (!string.IsNullOrEmpty(w.LoginTime) && !string.IsNullOrEmpty(w.Date))
            {
                // User is still active, calculate real-time working hours
                try
                {
                    var loginDateTime = DateTime.Parse($"{w.Date} {w.LoginTime}");
                    var duration = now - loginDateTime;
                    workingMinutes = (int)duration.TotalMinutes;
                }
                catch
                {
                    // If parsing fails, use 0
                    workingMinutes = 0;
                }
            }
            
            return new WorkLogDto
            {
                Id = w.Id,
                Date = w.Date ?? DateTime.UtcNow.ToString("yyyy-MM-dd"),
                DoctorId = w.DoctorId ?? "EMP-RAD",
                DoctorName = w.DoctorName ?? w.Name ?? "Unknown",
                LoginTime = w.LoginTime ?? "08:30 AM",
                LogoutTime = logoutTimeStr,
                WorkingMinutes = workingMinutes,
                PatientsHandled = w.PatientsScanned ?? 0
            };
        }).ToList();

        return ApiResponse<List<WorkLogDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<List<AuditRowDto>>> GetAuditLogsAsync(string? doctorId = null, string? category = null, string? search = null)
    {
        // Join with Users table to get doctor information
        var query = from audit in _db.AuditLogs
                    join user in _db.Users on audit.UserId equals user.Id into userGroup
                    from u in userGroup.DefaultIfEmpty()
                    select new { Audit = audit, User = u };

        // Filter by doctor/user ID if provided
        if (!string.IsNullOrWhiteSpace(doctorId) && doctorId != "all")
        {
            // Try to parse as integer (UserId)
            if (int.TryParse(doctorId, out var userIdInt))
            {
                query = query.Where(x => x.Audit.UserId == userIdInt);
            }
        }

        // Filter by category
        if (!string.IsNullOrWhiteSpace(category) && category != "all")
        {
            var cat = category.ToLower();
            if (cat == "bio-break") 
                query = query.Where(x => x.Audit.Action.Contains("Bio Break"));
            else if (cat == "consultation") 
                query = query.Where(x => x.Audit.Action.Contains("Consultation"));
            else if (cat == "reassignment") 
                query = query.Where(x => x.Audit.Action.Contains("Reassignment"));
        }

        // Search filter
        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.ToLower();
            query = query.Where(x =>
                x.Audit.Action.ToLower().Contains(s) ||
                (x.Audit.NewValues != null && x.Audit.NewValues.ToLower().Contains(s)) ||
                (x.Audit.EntityId != null && x.Audit.EntityId.ToLower().Contains(s))
            );
        }

        var list = await query
            .OrderByDescending(x => x.Audit.Timestamp)
            .ToListAsync();
        
        var dtos = list.Select(item =>
        {
            var a = item.Audit;
            var user = item.User;
            
            // Extract doctor name and ID
            var doctorName = user?.Name ?? "Unknown";
            var doctorEmployeeId = user?.EmployeeId ?? "EMP-RAD";
            
            // Extract room from EntityId (for room-related actions) or NewValues
            var room = "–";
            if (a.EntityName == "Room" && !string.IsNullOrEmpty(a.EntityId))
            {
                room = a.EntityId.Replace("room-", "Room ");
            }
            else if (!string.IsNullOrEmpty(a.NewValues) && a.NewValues.Contains(" in "))
            {
                // Try to extract room from NewValues string
                var parts = a.NewValues.Split(new[] { " in ", " from " }, StringSplitOptions.None);
                if (parts.Length > 1)
                {
                    var roomPart = parts[1].Split(' ')[0];
                    room = roomPart;
                }
            }
            
            // Extract case token from EntityId (for token-related actions)
            var caseToken = "–";
            if (a.EntityName == "Token" && !string.IsNullOrEmpty(a.EntityId))
            {
                caseToken = a.EntityId;
            }
            
            // Extract target specialist for consultations
            var targetSpecialist = "–";
            if (a.Action.Contains("Consultation") && !string.IsNullOrEmpty(a.NewValues))
            {
                // Parse "Consultation requested with <name>" pattern
                if (a.NewValues.Contains("with "))
                {
                    var withIndex = a.NewValues.IndexOf("with ") + 5;
                    var endIndex = a.NewValues.IndexOf(" for", withIndex);
                    if (endIndex == -1) endIndex = a.NewValues.Length;
                    
                    targetSpecialist = a.NewValues.Substring(withIndex, endIndex - withIndex).Trim();
                }
            }
            
            return new AuditRowDto
            {
                Date = a.Timestamp.ToString("dd MMM yyyy"),
                Time = a.Timestamp.ToString("hh:mm tt"),
                Action = a.Action,
                DoctorName = doctorName,
                DoctorId = doctorEmployeeId,
                Room = room,
                CaseToken = caseToken,
                TargetSpecialist = targetSpecialist,
                Notes = a.NewValues ?? ""
            };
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
