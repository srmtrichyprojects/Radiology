using Radiology.Domain.Enums;

namespace Radiology.Domain.Entities;

public class Room
{
    public string Id { get; set; } = string.Empty; // e.g. room-usg101, room-ct301
    public string Name { get; set; } = string.Empty;
    public string Modality { get; set; } = string.Empty;
    public string Status { get; set; } = "available"; // available, occupied, maintenance, locked
    public string? Radiologist { get; set; }
    public int? RadiologistId { get; set; }
    public bool OnBreak { get; set; }
    public string? ApprovalStatus { get; set; }
    public string? BlockReason { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public ICollection<Machine> Machines { get; set; } = new List<Machine>();
    public ICollection<Token> Tokens { get; set; } = new List<Token>();
}

public class Machine
{
    public string Id { get; set; } = string.Empty; // e.g. mach-usg01
    public string Name { get; set; } = string.Empty;
    public string Modality { get; set; } = string.Empty;
    public string Room { get; set; } = string.Empty;
    public string Status { get; set; } = "available"; // available, active, maintenance, locked
    
    /// <summary>
    /// Legacy field - maintained for backward compatibility with HOD workflow.
    /// Dual-written when Radiologist assigned via StaffAssignments.
    /// </summary>
    public string? Doctor { get; set; }
    
    /// <summary>
    /// Legacy field - deprecated but preserved for backward compatibility.
    /// </summary>
    public string? Nurse { get; set; }
    
    /// <summary>
    /// Legacy field - deprecated but preserved for backward compatibility.
    /// </summary>
    public string? Assistant { get; set; }
    
    public int MaxPatients { get; set; } = 20;
    public int QueueCapacity { get; set; } = 8;
    public string? LockReason { get; set; }
    public string? ApprovalStatus { get; set; }
    public string? AssignedRoomId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public Room? AssignedRoom { get; set; }
    public ICollection<Token> Tokens { get; set; } = new List<Token>();
    
    /// <summary>
    /// Staff assignments via normalized junction table (source of truth).
    /// </summary>
    public ICollection<MachineStaffAssignment> StaffAssignments { get; set; } = new List<MachineStaffAssignment>();
}

public class MachineLockRequest
{
    public string RequestId { get; set; } = string.Empty;
    public string MachineId { get; set; } = string.Empty;
    public string MachineName { get; set; } = string.Empty;
    public string Reason { get; set; } = string.Empty;
    public string RequestedBy { get; set; } = string.Empty;
    public DateTime RequestedDate { get; set; } = DateTime.UtcNow;
    public string Status { get; set; } = "pending"; // pending, approved, rejected
    public string? ApprovedBy { get; set; }
    public DateTime? ApprovalDate { get; set; }
    public string? Remarks { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}
