using Microsoft.EntityFrameworkCore;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class ResourceService : IResourceService
{
    private readonly RadiologyDbContext _db;

    public ResourceService(RadiologyDbContext db)
    {
        _db = db;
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

    public async Task<ApiResponse<List<MachineDto>>> GetMachinesAsync()
    {
        var machines = await _db.Machines
            .Where(m => m.Modality.ToLower() != "doppler" && m.Id != "MCH-DOP-01")
            .OrderBy(m => m.Name)
            .ToListAsync();
        var dtos = machines.Select(m => new MachineDto
        {
            Id = m.Id,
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
        var m = await _db.Machines.FindAsync(id);
        if (m == null) return ApiResponse<MachineDto>.Fail("Machine not found.");

        return ApiResponse<MachineDto>.Ok(new MachineDto
        {
            Id = m.Id,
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
            machine.Doctor = dto.NewDoctorName;
        }

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, "Doctor reassigned to room successfully.");
    }

    public async Task<ApiResponse<bool>> StartBioBreakAsync(BioBreakDto dto)
    {
        var room = await _db.Rooms.FindAsync(dto.RoomId);
        if (room != null)
        {
            room.OnBreak = true;
            room.Status = "maintenance";
        }

        _db.BreakLogs.Add(new BreakLog
        {
            RoomId = dto.RoomId,
            UserId = 1, // Fallback/resolved
            DurationMinutes = dto.BreakMinutes,
            Reason = "BioBreak",
            BreakStart = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, "Bio break started.");
    }

    public async Task<ApiResponse<bool>> EndBioBreakAsync(string roomId)
    {
        var room = await _db.Rooms.FindAsync(roomId);
        if (room != null)
        {
            room.OnBreak = false;
            room.Status = "available";
        }

        var activeBreak = await _db.BreakLogs
            .Where(b => b.RoomId == roomId && b.BreakEnd == null)
            .OrderByDescending(b => b.BreakStart)
            .FirstOrDefaultAsync();

        if (activeBreak != null)
        {
            activeBreak.BreakEnd = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, "Bio break ended. Resumed scanning.");
    }

    public async Task<ApiResponse<bool>> SetMachineLockAsync(string machineId, SetMachineLockDto dto)
    {
        var machine = await _db.Machines.FindAsync(machineId);
        if (machine != null)
        {
            machine.Status = dto.Locked ? "locked" : "active";
            machine.LockReason = dto.Reason;
        }

        _db.MachineLockRequests.Add(new MachineLockRequest
        {
            RequestId = $"req-{DateTime.UtcNow.Ticks}",
            MachineId = machineId,
            MachineName = machine?.Name ?? machineId,
            Reason = dto.Reason ?? (dto.Locked ? "Locked" : "Unlocked"),
            RequestedBy = dto.RequestedBy ?? "Staff",
            Status = dto.Locked ? "approved" : "cleared",
            RequestedDate = DateTime.UtcNow
        });

        await _db.SaveChangesAsync();
        return ApiResponse<bool>.Ok(true, $"Machine lock status updated to {(dto.Locked ? "locked" : "active")}.");
    }
}
