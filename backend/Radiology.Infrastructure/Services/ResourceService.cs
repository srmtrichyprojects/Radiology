using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class ResourceService : IResourceService
{
    private readonly RadiologyDbContext _db;
    private readonly ILogger<ResourceService> _logger;

    public ResourceService(RadiologyDbContext db, ILogger<ResourceService> logger)
    {
        _db = db;
        _logger = logger;
    }

    public async Task<ApiResponse<List<RoomDto>>> GetRoomsAsync()
    {
        var rooms = await _db.Rooms
            .Where(r => r.Modality.ToLower() != "doppler" && r.Id != "room-dop601")
            .OrderBy(r => r.Name)
            .ToListAsync();
        var dtos = rooms.Select(r => new RoomDto
        {
            Id = r.Id,
            Name = r.Name,
            Modality = r.Modality,
            Status = r.Status,
            Radiologist = r.Radiologist,
            RadiologistId = r.RadiologistId,
            ApprovalStatus = r.ApprovalStatus,
            BlockReason = r.BlockReason,
            OnBreak = r.OnBreak
        }).ToList();

        return ApiResponse<List<RoomDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<RoomDto>> GetRoomByIdAsync(string id)
    {
        var r = await _db.Rooms.FindAsync(id);
        if (r == null) return ApiResponse<RoomDto>.Fail("Room not found.");

        return ApiResponse<RoomDto>.Ok(new RoomDto
        {
            Id = r.Id,
            Name = r.Name,
            Modality = r.Modality,
            Status = r.Status,
            Radiologist = r.Radiologist,
            RadiologistId = r.RadiologistId,
            ApprovalStatus = r.ApprovalStatus,
            BlockReason = r.BlockReason,
            OnBreak = r.OnBreak
        });
    }

    private static readonly Dictionary<string, string> CanonicalDisplayIds = new(StringComparer.OrdinalIgnoreCase)
    {
        { "MCH-CT-01", "MAC-CT-1" },
        { "MCH-MAM-01", "MAC-MAM-1" },
        { "MCH-MRI-01", "MAC-MRI-1" },
        { "MCH-USG-01", "MAC-USG-1" },
        { "MCH-XR-01", "MAC-XR-1" },
        { "mach-ct01", "MAC-CT-1" },
        { "mach-mam01", "MAC-MAM-1" },
        { "mach-mri01", "MAC-MRI-1" },
        { "mach-usg01", "MAC-USG-1" },
        { "mach-xray01", "MAC-XR-1" },
        { "MAC-CT-1", "MAC-CT-1" },
        { "MAC-MAM-1", "MAC-MAM-1" },
        { "MAC-MRI-1", "MAC-MRI-1" },
        { "MAC-USG-1", "MAC-USG-1" },
        { "MAC-XR-1", "MAC-XR-1" },
    };

    private static readonly Dictionary<string, string> MachineIdAliases = new(StringComparer.OrdinalIgnoreCase)
    {
        // Map display IDs to actual database IDs (verified lowercase legacy format)
        { "MAC-CT-1", "mach-ct01" },
        { "MAC-XR-1", "mach-xray01" },
        { "MAC-MAM-1", "mach-mam01" },
        { "MAC-MRI-1", "mach-mri01" },
        { "MAC-USG-1", "mach-usg01" },
        { "MAC-DOP-1", "mach-dop01" },
        // Also accept uppercase MCH-* format (maps to actual database IDs)
        { "MCH-CT-01", "mach-ct01" },
        { "MCH-XR-01", "mach-xray01" },
        { "MCH-MAM-01", "mach-mam01" },
        { "MCH-MRI-01", "mach-mri01" },
        { "MCH-USG-01", "mach-usg01" },
        { "MCH-DOP-01", "mach-dop01" },
        // Legacy lowercase IDs (identity mapping to actual database IDs)
        { "mach-ct01", "mach-ct01" },
        { "mach-xray01", "mach-xray01" },
        { "mach-mam01", "mach-mam01" },
        { "mach-mri01", "mach-mri01" },
        { "mach-usg01", "mach-usg01" },
        { "mach-dop01", "mach-dop01" },
    };

    public static string ToCanonicalId(string id) =>
        CanonicalDisplayIds.TryGetValue(id, out var cId) ? cId : id.ToUpper();

    private async Task<Machine?> FindMachineAsync(string id)
    {
        var target = id.Trim();
        
        // Try direct match first
        var match = await _db.Machines.FirstOrDefaultAsync(m => m.Id.ToLower() == target.ToLower());
        if (match != null) return match;

        // Try alias lookup
        if (MachineIdAliases.TryGetValue(target, out var dbId))
        {
            return await _db.Machines.FirstOrDefaultAsync(m => m.Id.ToLower() == dbId.ToLower());
        }
        
        return null;
    }

    public async Task<ApiResponse<List<MachineDto>>> GetMachinesAsync()
    {
        var machines = await _db.Machines
            .Where(m => m.Modality.ToLower() != "doppler" && m.Id != "MCH-DOP-01" && m.Id != "mach-dop01")
            .OrderBy(m => m.Name)
            .ToListAsync();
        var dtos = machines.Select(m => new MachineDto
        {
            Id = ToCanonicalId(m.Id),
            Name = m.Name,
            Modality = m.Modality,
            Room = m.Room,
            Status = m.Status,
            Doctor = m.Doctor,
            Nurse = m.Nurse,
            Assistant = m.Assistant,
            MaxPatients = m.MaxPatients,
            QueueCapacity = m.QueueCapacity,
            ApprovalStatus = m.ApprovalStatus,
            LockReason = m.LockReason
        }).ToList();

        return ApiResponse<List<MachineDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<MachineDto>> GetMachineByIdAsync(string id)
    {
        var m = await FindMachineAsync(id);
        if (m == null) return ApiResponse<MachineDto>.Fail("Machine not found.");

        return ApiResponse<MachineDto>.Ok(new MachineDto
        {
            Id = ToCanonicalId(m.Id),
            Name = m.Name,
            Modality = m.Modality,
            Room = m.Room,
            Status = m.Status,
            Doctor = m.Doctor,
            Nurse = m.Nurse,
            Assistant = m.Assistant,
            MaxPatients = m.MaxPatients,
            QueueCapacity = m.QueueCapacity,
            ApprovalStatus = m.ApprovalStatus,
            LockReason = m.LockReason
        });
    }

    public async Task<ApiResponse<List<ModalityDto>>> GetModalitiesAsync()
    {
        var modalities = await _db.Modalities
            .Include(m => m.Protocols)
            .OrderBy(m => m.Name)
            .ToListAsync();

        var dtos = modalities.Select(m => new ModalityDto
        {
            Id = m.Id,
            Name = m.Name,
            Color = m.Color,
            Protocols = m.Protocols.Select(p => new ProtocolDto
            {
                Id = p.Id,
                Name = p.Name,
                Duration = p.Duration,
                ModalityId = p.ModalityId,
                ProtocolCode = p.Id
            }).ToList()
        }).ToList();

        return ApiResponse<List<ModalityDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<List<ProtocolDto>>> GetProtocolsAsync(string? modalityId = null)
    {
        var query = _db.ScanProtocols.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(modalityId))
        {
            query = query.Where(p => p.ModalityId.ToLower() == modalityId.ToLower());
        }

        var protos = await query.OrderBy(p => p.Name).ToListAsync();
        var dtos = protos.Select(p => new ProtocolDto
        {
            Id = p.Id,
            Name = p.Name,
            Duration = p.Duration,
            ModalityId = p.ModalityId,
            ProtocolCode = p.Id
        }).ToList();

        return ApiResponse<List<ProtocolDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<ProtocolDto>> CreateProtocolAsync(ProtocolDto dto)
    {
        var id = !string.IsNullOrWhiteSpace(dto.Id)
            ? dto.Id
            : (dto.ProtocolCode ?? $"proto-{Guid.NewGuid():N}".Substring(0, 8));

        var proto = new ScanProtocol
        {
            Id = id,
            Name = dto.Name,
            Duration = dto.Duration > 0 ? dto.Duration : 15,
            ModalityId = dto.ModalityId ?? "ct"
        };

        _db.ScanProtocols.Add(proto);
        await _db.SaveChangesAsync();

        return ApiResponse<ProtocolDto>.Ok(new ProtocolDto
        {
            Id = proto.Id,
            Name = proto.Name,
            Duration = proto.Duration,
            ModalityId = proto.ModalityId,
            ProtocolCode = proto.Id
        }, "Protocol created successfully.");
    }

    public async Task<ApiResponse<ProtocolDto>> UpdateProtocolDurationAsync(string id, int durationMinutes)
    {
        var cleanId = id.Trim().ToLower();
        var proto = await _db.ScanProtocols.FindAsync(id)
            ?? await _db.ScanProtocols.FirstOrDefaultAsync(p =>
                p.Id.ToLower() == cleanId ||
                cleanId.Contains(p.Id.ToLower()) ||
                p.Id.ToLower().Contains(cleanId));

        if (proto == null)
        {
            var modalityId = cleanId.StartsWith("p-ct") || cleanId.Contains("ct") ? "ct"
                : (cleanId.StartsWith("p-mam") || cleanId.Contains("mam") ? "mammogram"
                : (cleanId.StartsWith("p-mri") || cleanId.Contains("mri") ? "mri"
                : (cleanId.StartsWith("p-usg") || cleanId.Contains("usg") || cleanId.Contains("ultra") ? "ultrasound" : "xray")));

            proto = new ScanProtocol
            {
                Id = id,
                Name = id,
                Duration = durationMinutes,
                ModalityId = modalityId
            };
            _db.ScanProtocols.Add(proto);
        }
        else
        {
            proto.Duration = durationMinutes;
        }

        await _db.SaveChangesAsync();

        return ApiResponse<ProtocolDto>.Ok(new ProtocolDto
        {
            Id = proto.Id,
            Name = proto.Name,
            Duration = proto.Duration,
            ModalityId = proto.ModalityId,
            ProtocolCode = proto.Id
        }, "Protocol duration updated.");
    }

    public async Task<ApiResponse<bool>> ReassignRoomDoctorAsync(ReassignDoctorDto dto)
    {
        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync();
            
            try
            {
                var room = await _db.Rooms.FindAsync(dto.RoomId);
                if (room != null)
                {
                    room.Radiologist = dto.NewDoctorName;
                    if (int.TryParse(dto.NewDoctorId, out var dId))
                    {
                        room.RadiologistId = dId;
                    }
                }

                var machine = await _db.Machines.FirstOrDefaultAsync(m => m.AssignedRoomId == dto.RoomId || m.Room == dto.RoomId);
                if (machine != null)
                {
                    // Legacy field - preserve for backward compatibility
                    machine.Doctor = dto.NewDoctorName;
                    
                    // ✅ DUAL-WRITE: Update junction table to maintain consistency
                    if (int.TryParse(dto.NewDoctorId, out var userId))
                    {
                        var user = await _db.Users.FindAsync(userId);
                        if (user != null && user.IsActive && (user.Role == UserRole.Radiologist || user.Role == UserRole.HOD))
                        {
                            var existing = await _db.MachineStaffAssignments
                                .FirstOrDefaultAsync(a => a.MachineId == machine.Id && a.Role == "Radiologist");
                            
                            if (existing != null)
                            {
                                // Update existing assignment (reassignment)
                                existing.UserId = userId;
                                existing.AssignedAt = DateTime.UtcNow;
                                existing.AssignedBy = "HOD Reassignment";
                                existing.UpdatedAt = DateTime.UtcNow;
                            }
                            else
                            {
                                // Create new assignment if none exists
                                _db.MachineStaffAssignments.Add(new MachineStaffAssignment
                                {
                                    MachineId = machine.Id,
                                    UserId = userId,
                                    Role = "Radiologist",
                                    AssignedAt = DateTime.UtcNow,
                                    AssignedBy = "HOD Reassignment",
                                    CreatedAt = DateTime.UtcNow
                                });
                            }
                        }
                    }
                    
                    machine.UpdatedAt = DateTime.UtcNow;
                }

                // Create Audit Log entry for Room Reassignment
                var roomName = room?.Name ?? dto.RoomId;
                var oldDoctorName = room?.Radiologist ?? "Previous Radiologist";
                
                _db.AuditLogs.Add(new AuditLog
                {
                    UserId = room?.RadiologistId,
                    Action = "Room Reassignment",
                    EntityName = "Room",
                    EntityId = dto.RoomId,
                    OldValues = $"Previous: {oldDoctorName}",
                    NewValues = $"Reassigned from {oldDoctorName} to {dto.NewDoctorName} in {roomName}",
                    Timestamp = DateTime.UtcNow
                });

                await _db.SaveChangesAsync();
                await transaction.CommitAsync();
            
                return ApiResponse<bool>.Ok(true, "Doctor reassigned to room successfully.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to reassign doctor: {ex.Message}");
            }
        });
    }

    public async Task<ApiResponse<bool>> StartBioBreakAsync(BioBreakDto dto, int? userId = null)
    {
        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync();
            
            try
            {
                // 1. Check for existing active break in this room
                var existingActiveBreak = await _db.BreakLogs
                    .Where(b => b.RoomId == dto.RoomId && b.BreakEnd == null)
                    .FirstOrDefaultAsync();
                    
                if (existingActiveBreak != null)
                {
                    await transaction.RollbackAsync();
                    return ApiResponse<bool>.Fail("A Bio Break is already active in this room. Please end the current break before starting a new one.");
                }
                
                // 2. Get room and store previous status
                var room = await _db.Rooms.FindAsync(dto.RoomId);
                string previousStatus = "available";
                string roomName = room?.Name ?? dto.RoomId;
                
                if (room != null)
                {
                    previousStatus = string.IsNullOrWhiteSpace(room.Status) ? "available" : room.Status;
                    room.OnBreak = true;
                    room.Status = "maintenance";
                    room.UpdatedAt = DateTime.UtcNow;
                }

                // 3. Create break log with previous status stored in Reason
                var breakLog = new BreakLog
                {
                    RoomId = dto.RoomId,
                    UserId = userId ?? 1,
                    DurationMinutes = dto.BreakMinutes,
                    Reason = $"BioBreak|PrevStatus:{previousStatus}",
                    BreakStart = DateTime.UtcNow
                };
                _db.BreakLogs.Add(breakLog);
                await _db.SaveChangesAsync(); // Get BreakLog.Id
                
                // 4. Query waiting tokens for today (use UTC date for consistency)
                var currentDate = DateTime.UtcNow.ToString("yyyy-MM-dd");
                var waitingTokenIds = await _db.Tokens
                    .Where(t => t.RoomId == dto.RoomId && 
                                t.Status == TokenStatus.Waiting &&
                                t.SequenceDate == currentDate)
                    .Select(t => t.Id)
                    .ToListAsync();

                // 5. Use parameterized ON CONFLICT DO NOTHING for idempotent inserts
                if (waitingTokenIds.Any())
                {
                    // Build parameterized query with positional parameters for PostgreSQL
                    var parameters = new List<object>();
                    var tokenIdParams = new List<string>();
                    
                    for (int i = 0; i < waitingTokenIds.Count; i++)
                    {
                        tokenIdParams.Add($"{{{i}}}");
                        parameters.Add(waitingTokenIds[i]);
                    }
                    
                    // Add breakLogId as the last parameter
                    var breakLogIdParam = $"{{{waitingTokenIds.Count}}}";
                    parameters.Add(breakLog.Id);
                    
                    var sql = $@"
                        INSERT INTO token_break_adjustments (""TokenId"", ""BreakLogId"", ""AdjustmentMinutes"", ""AppliedAt"")
                        SELECT unnest(ARRAY[{string.Join(", ", tokenIdParams)}]::text[]), {breakLogIdParam}, 15, NOW()
                        ON CONFLICT (""TokenId"", ""BreakLogId"") DO NOTHING";
                    
                    await _db.Database.ExecuteSqlRawAsync(sql, parameters.ToArray());
                }
                
                // 6. Create Audit Log entry for Bio Break Start
                var doctorName = dto.DoctorName ?? "Radiologist";
                if (userId.HasValue)
                {
                    var user = await _db.Users.FindAsync(userId.Value);
                    if (user != null)
                    {
                        doctorName = user.Name;
                    }
                }
                
                _db.AuditLogs.Add(new AuditLog
                {
                    UserId = userId,
                    Action = "Bio Break Started",
                    EntityName = "Room",
                    EntityId = dto.RoomId,
                    NewValues = $"Bio break started in {roomName} for {dto.BreakMinutes} minutes",
                    Timestamp = DateTime.UtcNow
                });
                
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();
                return ApiResponse<bool>.Ok(true, "Bio break started.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to start bio break: {ex.Message}");
            }
        });
    }

    public async Task<ApiResponse<bool>> EndBioBreakAsync(string roomId, int? userId = null)
    {
        var activeBreak = await _db.BreakLogs
            .Where(b => b.RoomId == roomId && b.BreakEnd == null)
            .OrderByDescending(b => b.BreakStart)
            .FirstOrDefaultAsync();

        // Idempotent: If no active break, return success
        if (activeBreak == null)
        {
            return ApiResponse<bool>.Ok(true, "No active break to end.");
        }

        // Extract previous status from Reason field
        string restoredStatus = "available";
        if (!string.IsNullOrWhiteSpace(activeBreak.Reason) && activeBreak.Reason.Contains("PrevStatus:"))
        {
            var parts = activeBreak.Reason.Split('|');
            foreach (var part in parts)
            {
                if (part.StartsWith("PrevStatus:"))
                {
                    restoredStatus = part.Substring(11).Trim();
                    break;
                }
            }
        }

        // Set break end and calculate actual duration
        var endTime = DateTime.UtcNow;
        activeBreak.BreakEnd = endTime;
        var actualDuration = (int)(activeBreak.BreakEnd.Value - activeBreak.BreakStart!.Value).TotalMinutes;
        activeBreak.DurationMinutes = actualDuration;  // Actual elapsed time (separate from fixed 15-min adjustment)
        activeBreak.UpdatedAt = endTime;

        // Restore room to previous status
        var room = await _db.Rooms.FindAsync(roomId);
        string roomName = room?.Name ?? roomId;
        if (room != null)
        {
            room.OnBreak = false;
            room.Status = restoredStatus;
            room.UpdatedAt = endTime;
        }

        // Create Audit Log entry for Bio Break End
        string doctorName = "Radiologist";
        if (userId.HasValue)
        {
            var user = await _db.Users.FindAsync(userId.Value);
            if (user != null)
            {
                doctorName = user.Name;
            }
        }
        else if (activeBreak.UserId > 0)
        {
            var user = await _db.Users.FindAsync(activeBreak.UserId);
            if (user != null)
            {
                doctorName = user.Name;
                userId = user.Id;
            }
        }
        
        _db.AuditLogs.Add(new AuditLog
        {
            UserId = userId,
            Action = "Bio Break Ended",
            EntityName = "Room",
            EntityId = roomId,
            NewValues = $"Bio break ended in {roomName} after {actualDuration} minutes. Returned to work.",
            Timestamp = endTime
        });

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, $"Bio break ended. Room restored to '{restoredStatus}' status.");
    }

    public async Task<ApiResponse<Dictionary<string, int>>> GetTokenBreakAdjustmentsAsync(string roomId)
    {
        var currentDate = DateTime.UtcNow.ToString("yyyy-MM-dd");
        
        // Query all adjustments for waiting tokens in this room today
        var adjustments = await _db.TokenBreakAdjustments
            .Include(tba => tba.Token)
            .Include(tba => tba.BreakLog)
            .Where(tba => tba.BreakLog.RoomId == roomId &&
                          tba.Token.Status == TokenStatus.Waiting &&
                          tba.Token.SequenceDate == currentDate)
            .GroupBy(tba => tba.TokenId)
            .Select(g => new 
            { 
                TokenId = g.Key, 
                TotalAdjustment = g.Sum(tba => tba.AdjustmentMinutes) 
            })
            .ToDictionaryAsync(x => x.TokenId, x => x.TotalAdjustment);
        
        return ApiResponse<Dictionary<string, int>>.Ok(adjustments);
    }

    public async Task<ApiResponse<bool>> SetMachineLockAsync(string machineId, SetMachineLockDto dto)
    {
        var machine = await FindMachineAsync(machineId);
        if (machine == null)
        {
            return ApiResponse<bool>.Fail($"Machine '{machineId}' not found.");
        }

        // Update machine status based on lock/unlock operation
        if (dto.Locked)
        {
            machine.Status = "locked";
            machine.LockReason = dto.Reason;
            machine.ApprovalStatus = null;  // Clear any pending approval when locking
            
            // CRITICAL FIX: Cancel any pending HOD requests when Admin locks directly
            // This prevents orphaned "Pending Approval" requests that block future requests
            var pendingRequests = await _db.MachineLockRequests
                .Where(r => r.MachineId.ToLower() == machine.Id.ToLower() && 
                           (r.Status == "Pending Approval" || r.Status == "pending"))
                .ToListAsync();
            
            foreach (var pendingReq in pendingRequests)
            {
                pendingReq.Status = "Superseded";
                pendingReq.Remarks = $"Superseded by direct Admin lock on {DateTime.UtcNow:yyyy-MM-dd HH:mm}";
                pendingReq.UpdatedAt = DateTime.UtcNow;
            }
        }
        else
        {
            // Unlocking: restore to operational status
            machine.Status = "operational";
            machine.LockReason = null;
            machine.ApprovalStatus = null;  // Clear any pending approval
            
            // CRITICAL FIX: Mark the most recent approved/locked request as completed
            // This provides proper audit trail for the unlock operation
            var lastApprovedRequest = await _db.MachineLockRequests
                .Where(r => r.MachineId.ToLower() == machine.Id.ToLower() && 
                           (r.Status == "Approved" || r.Status == "approved"))
                .OrderByDescending(r => r.RequestedDate)
                .FirstOrDefaultAsync();
            
            if (lastApprovedRequest != null)
            {
                lastApprovedRequest.Status = "Completed";
                lastApprovedRequest.Remarks = $"Unlocked by {dto.RequestedBy ?? "Admin"} on {DateTime.UtcNow:yyyy-MM-dd HH:mm}";
                lastApprovedRequest.UpdatedAt = DateTime.UtcNow;
            }
        }
        
        machine.UpdatedAt = DateTime.UtcNow;

        // Create audit record for this admin action
        _db.MachineLockRequests.Add(new MachineLockRequest
        {
            RequestId = $"req-{DateTime.UtcNow.Ticks}",
            MachineId = machine.Id,
            MachineName = machine.Name,
            Reason = dto.Reason ?? (dto.Locked ? "Locked" : "Unlocked"),
            RequestedBy = dto.RequestedBy ?? "Staff",
            Status = dto.Locked ? "approved" : "cleared",
            RequestedDate = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, $"Machine lock status updated to {(dto.Locked ? "locked" : "operational")}.");
    }

    public async Task<ApiResponse<List<MachineLockRequestDto>>> GetMachineLockRequestsAsync()
    {
        var reqs = await _db.MachineLockRequests
            .OrderByDescending(r => r.RequestedDate)
            .ToListAsync();

        var dtos = reqs.Select(r => new MachineLockRequestDto
        {
            ReqId = r.RequestId,
            MachineId = ToCanonicalId(r.MachineId),
            Name = r.MachineName,
            Request = "Lock",
            Reason = r.Reason,
            RequestedBy = r.RequestedBy,
            RequestedDate = r.RequestedDate.ToString("yyyy-MM-dd HH:mm"),
            Status = r.Status,
            Remarks = string.IsNullOrWhiteSpace(r.Remarks) ? "-" : (r.Remarks.StartsWith("[PrevStatus:") ? "-" : r.Remarks)
        }).ToList();

        return ApiResponse<List<MachineLockRequestDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<MachineLockRequestDto>> CreateMachineLockRequestAsync(CreateMachineLockRequestDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.MachineId))
            return ApiResponse<MachineLockRequestDto>.Fail("MachineId is required.");

        var machine = await FindMachineAsync(dto.MachineId);
        if (machine == null)
            return ApiResponse<MachineLockRequestDto>.Fail($"Machine '{dto.MachineId}' not found.");

        var canonicalId = ToCanonicalId(machine.Id);

        // Condition 4: Prevent duplicate pending requests
        var hasPending = await _db.MachineLockRequests.AnyAsync(r =>
            (r.MachineId.ToLower() == canonicalId.ToLower() || r.MachineId.ToLower() == machine.Id.ToLower()) &&
            (r.Status == "Pending Approval" || r.Status == "pending"));

        if (hasPending || machine.ApprovalStatus == "Pending Approval")
        {
            return ApiResponse<MachineLockRequestDto>.Fail("A pending lock request already exists for this machine.");
        }

        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            // Condition 3: Use database transactions
            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                var allReqs = await _db.MachineLockRequests.Select(r => r.RequestId).ToListAsync();
                int maxNum = 0;
                foreach (var reqId in allReqs)
                {
                    if (reqId.StartsWith("REQ-MCH-", StringComparison.OrdinalIgnoreCase))
                    {
                        if (int.TryParse(reqId.Substring(8), out var n) && n > maxNum)
                        {
                            maxNum = n;
                        }
                    }
                }
                var newReqId = $"REQ-MCH-{(maxNum + 1):D3}";

                // Condition 2: Store machine's actual previous status
                var previousStatus = string.IsNullOrWhiteSpace(machine.Status) ? "active" : machine.Status;

                var request = new MachineLockRequest
                {
                    RequestId = newReqId,
                    MachineId = machine.Id,  // Store actual database ID, not display format
                    MachineName = !string.IsNullOrWhiteSpace(dto.MachineName) ? dto.MachineName : machine.Name,
                    Reason = !string.IsNullOrWhiteSpace(dto.Reason) ? dto.Reason : "Machine Maintenance",
                    RequestedBy = !string.IsNullOrWhiteSpace(dto.RequestedBy) ? dto.RequestedBy : "HOD",
                    RequestedDate = DateTime.UtcNow,
                    Status = "Pending Approval",
                    Remarks = $"[PrevStatus:{previousStatus}] -",
                    CreatedAt = DateTime.UtcNow
                };

                _db.MachineLockRequests.Add(request);

                // Update machine to show Pending Lock
                machine.ApprovalStatus = "Pending Approval";
                machine.LockReason = $"PrevStatus:{previousStatus}|{request.Reason}";
                machine.UpdatedAt = DateTime.UtcNow;

                await _db.SaveChangesAsync();
                await tx.CommitAsync();

                var resultDto = new MachineLockRequestDto
                {
                    ReqId = request.RequestId,
                    MachineId = canonicalId,
                    Name = request.MachineName,
                    Request = "Lock",
                    Reason = request.Reason,
                    RequestedBy = request.RequestedBy,
                    RequestedDate = request.RequestedDate.ToString("yyyy-MM-dd HH:mm"),
                    Status = request.Status,
                    Remarks = "-"
                };

                return ApiResponse<MachineLockRequestDto>.Ok(resultDto, "Machine lock request created successfully.");
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return ApiResponse<MachineLockRequestDto>.Fail($"Failed to create lock request: {ex.Message}");
            }
        });
    }

    public async Task<ApiResponse<bool>> ApproveMachineLockRequestAsync(string requestId, string adminName)
    {
        var request = await _db.MachineLockRequests.FirstOrDefaultAsync(r => r.RequestId == requestId);
        if (request == null)
            return ApiResponse<bool>.Fail($"Lock request '{requestId}' not found.");

        // Condition 4: Prevent repeated actions
        if (request.Status != "Pending Approval" && request.Status != "pending")
        {
            return ApiResponse<bool>.Fail($"Request '{requestId}' has already been processed ({request.Status}).");
        }

        var machine = await FindMachineAsync(request.MachineId);

        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                request.Status = "Approved";
                request.ApprovedBy = !string.IsNullOrWhiteSpace(adminName) ? adminName : "Admin";
                request.ApprovalDate = DateTime.UtcNow;
                request.Remarks = "Approved by Admin";
                request.UpdatedAt = DateTime.UtcNow;

                if (machine != null)
                {
                    machine.Status = "locked";
                    machine.ApprovalStatus = null;
                    machine.LockReason = request.Reason;
                    machine.UpdatedAt = DateTime.UtcNow;
                }

                await _db.SaveChangesAsync();
                await tx.CommitAsync();

                return ApiResponse<bool>.Ok(true, $"Request '{requestId}' approved successfully. Machine locked.");
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to approve lock request: {ex.Message}");
            }
        });
    }

    public async Task<ApiResponse<bool>> RejectMachineLockRequestAsync(string requestId, string adminName, string? remarks)
    {
        var request = await _db.MachineLockRequests.FirstOrDefaultAsync(r => r.RequestId == requestId);
        if (request == null)
            return ApiResponse<bool>.Fail($"Lock request '{requestId}' not found.");

        // Condition 4: Prevent repeated actions
        if (request.Status != "Pending Approval" && request.Status != "pending")
        {
            return ApiResponse<bool>.Fail($"Request '{requestId}' has already been processed ({request.Status}).");
        }

        var machine = await FindMachineAsync(request.MachineId);

        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var tx = await _db.Database.BeginTransactionAsync();
            try
            {
                var finalRemarks = !string.IsNullOrWhiteSpace(remarks) ? remarks.Trim() : "Rejected by Admin";
                request.Status = "Rejected";
                request.ApprovedBy = !string.IsNullOrWhiteSpace(adminName) ? adminName : "Admin";
                request.ApprovalDate = DateTime.UtcNow;
                request.Remarks = finalRemarks;
                request.UpdatedAt = DateTime.UtcNow;

                if (machine != null)
                {
                    // Condition 2: Restore machine's exact previous status
                    string restoredStatus = "active";
                    if (!string.IsNullOrWhiteSpace(machine.LockReason) && machine.LockReason.StartsWith("PrevStatus:"))
                    {
                        var pipeIdx = machine.LockReason.IndexOf('|');
                        var prevStatusStr = pipeIdx > 0 
                            ? machine.LockReason.Substring(11, pipeIdx - 11) 
                            : machine.LockReason.Substring(11);
                        if (!string.IsNullOrWhiteSpace(prevStatusStr))
                        {
                            restoredStatus = prevStatusStr.Trim();
                        }
                    }
                    else if (!string.IsNullOrWhiteSpace(request.Remarks) && request.Remarks.Contains("[PrevStatus:"))
                    {
                        var start = request.Remarks.IndexOf("[PrevStatus:") + 12;
                        var end = request.Remarks.IndexOf(']', start);
                        if (end > start)
                        {
                            restoredStatus = request.Remarks.Substring(start, end - start).Trim();
                        }
                    }

                    machine.Status = restoredStatus;
                    machine.ApprovalStatus = null;
                    machine.LockReason = null;
                    machine.UpdatedAt = DateTime.UtcNow;
                }

                await _db.SaveChangesAsync();
                await tx.CommitAsync();

                return ApiResponse<bool>.Ok(true, $"Request '{requestId}' rejected. Machine status restored to '{machine?.Status}'.");
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to reject lock request: {ex.Message}");
            }
        });
    }

    // ============================================
    // Machine Staff Assignment Methods
    // ============================================

    public async Task<ApiResponse<bool>> AssignStaffToMachineAsync(string machineId, AssignStaffToMachineDto dto)
    {
        var machine = await FindMachineAsync(machineId);
        if (machine == null)
            return ApiResponse<bool>.Fail($"Machine {machineId} not found.");

        var roleAssignments = new Dictionary<string, int?>
        {
            { "Radiologist", dto.RadiologistId },
            { "Nurse", dto.NurseId },
            { "Technician", dto.TechnicianId },
            { "PGStudent", dto.PGStudentId },
            { "Intern", dto.InternId }
        };

        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync();
            try
            {
                foreach (var (role, userId) in roleAssignments)
                {
                    // Find existing assignment for this role
                    var existing = await _db.MachineStaffAssignments
                        .FirstOrDefaultAsync(a => a.MachineId == machine.Id && a.Role == role);

                    if (userId.HasValue)
                    {
                        // Validate user exists and is active
                        var user = await _db.Users.FindAsync(userId.Value);
                        if (user == null)
                            return ApiResponse<bool>.Fail($"User with ID {userId} not found.");
                        
                        if (!user.IsActive)
                            return ApiResponse<bool>.Fail($"User {user.Name} (ID {userId}) is not active.");

                        // Validate user has correct role (Radiologist accepts HOD)
                        var userRoleStr = user.Role.ToString();
                        if (userRoleStr != role && !(role == "Radiologist" && userRoleStr == "HOD"))
                        {
                            return ApiResponse<bool>.Fail($"User {user.Name} has role {userRoleStr}, cannot be assigned as {role}.");
                        }

                        if (existing != null)
                        {
                            // Update existing assignment (reassignment)
                            existing.UserId = userId.Value;
                            existing.AssignedAt = DateTime.UtcNow;
                            existing.AssignedBy = dto.AssignedBy;
                            existing.UpdatedAt = DateTime.UtcNow;
                        }
                        else
                        {
                            // Create new assignment
                            _db.MachineStaffAssignments.Add(new MachineStaffAssignment
                            {
                                MachineId = machine.Id,
                                UserId = userId.Value,
                                Role = role,
                                AssignedAt = DateTime.UtcNow,
                                AssignedBy = dto.AssignedBy,
                                CreatedAt = DateTime.UtcNow
                            });
                        }

                        // Dual-write: Maintain legacy Machine.Doctor for backward compatibility
                        if (role == "Radiologist")
                        {
                            machine.Doctor = user.Name;
                        }
                    }
                    else if (existing != null)
                    {
                        // Remove assignment if userId is null
                        _db.MachineStaffAssignments.Remove(existing);

                        // Clear legacy field
                        if (role == "Radiologist")
                        {
                            machine.Doctor = null;
                        }
                    }
                }

                machine.UpdatedAt = DateTime.UtcNow;
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();

                return ApiResponse<bool>.Ok(true, "Staff assigned successfully.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to assign staff: {ex.Message}");
            }
        });
    }

    public async Task<ApiResponse<MachineStaffDto>> GetMachineStaffAssignmentsAsync(string machineId)
    {
        var machine = await FindMachineAsync(machineId);
        if (machine == null)
            return ApiResponse<MachineStaffDto>.Fail($"Machine {machineId} not found.");

        var assignments = await _db.MachineStaffAssignments
            .Include(a => a.User)
            .Where(a => a.MachineId == machine.Id)
            .ToListAsync();

        var dto = new MachineStaffDto();

        foreach (var assignment in assignments)
        {
            if (assignment.User == null) continue;

            switch (assignment.Role)
            {
                case "Radiologist":
                    dto.RadiologistId = assignment.UserId;
                    dto.RadiologistName = assignment.User.Name;
                    break;
                case "Nurse":
                    dto.NurseId = assignment.UserId;
                    dto.NurseName = assignment.User.Name;
                    break;
                case "Technician":
                    dto.TechnicianId = assignment.UserId;
                    dto.TechnicianName = assignment.User.Name;
                    break;
                case "PGStudent":
                    dto.PGStudentId = assignment.UserId;
                    dto.PGStudentName = assignment.User.Name;
                    break;
                case "Intern":
                    dto.InternId = assignment.UserId;
                    dto.InternName = assignment.User.Name;
                    break;
            }
        }

        return ApiResponse<MachineStaffDto>.Ok(dto);
    }

    public async Task<ApiResponse<bool>> RemoveStaffAssignmentAsync(string machineId, string role)
    {
        var machine = await FindMachineAsync(machineId);
        if (machine == null)
            return ApiResponse<bool>.Fail($"Machine {machineId} not found.");

        var validRoles = new[] { "Radiologist", "Nurse", "Technician", "PGStudent", "Intern" };
        if (!validRoles.Contains(role))
            return ApiResponse<bool>.Fail($"Invalid role: {role}. Must be one of: {string.Join(", ", validRoles)}");

        var assignment = await _db.MachineStaffAssignments
            .FirstOrDefaultAsync(a => a.MachineId == machine.Id && a.Role == role);

        if (assignment == null)
            return ApiResponse<bool>.Fail($"No {role} assignment found for machine {machineId}.");

        // Create execution strategy to wrap transaction as a retriable unit
        var strategy = _db.Database.CreateExecutionStrategy();

        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _db.Database.BeginTransactionAsync();
            try
            {
                _db.MachineStaffAssignments.Remove(assignment);

                // Clear legacy field if Radiologist removed
                if (role == "Radiologist")
                {
                    machine.Doctor = null;
                }

                machine.UpdatedAt = DateTime.UtcNow;
                await _db.SaveChangesAsync();
                await transaction.CommitAsync();

                return ApiResponse<bool>.Ok(true, $"{role} assignment removed successfully.");
            }
            catch (Exception ex)
            {
                await transaction.RollbackAsync();
                return ApiResponse<bool>.Fail($"Failed to remove {role} assignment: {ex.Message}");
            }
        });
    }
}
