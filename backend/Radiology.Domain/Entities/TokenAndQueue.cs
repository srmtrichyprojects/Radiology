using Radiology.Domain.Enums;

namespace Radiology.Domain.Entities;

public class Token
{
    public string Id { get; set; } = string.Empty;
    public string TokenNumber { get; set; } = string.Empty; // e.g. T-001, USG-123
    public int PatientId { get; set; }
    public string? RoomId { get; set; }
    public string? MachineId { get; set; }
    public string? ModalityId { get; set; }
    public string? ProtocolId { get; set; }
    public string? DoctorId { get; set; }
    public PriorityLevel Priority { get; set; } = PriorityLevel.P3;
    public TokenStatus Status { get; set; } = TokenStatus.Waiting;
    public string? TimeStarted { get; set; }
    public string? EstimatedWait { get; set; }
    public DateTime? ScheduledDate { get; set; }
    public string? SequenceDate { get; set; } = DateTime.UtcNow.ToString("yyyy-MM-dd");
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    // Navigation properties
    public Patient Patient { get; set; } = null!;
    public Room? Room { get; set; }
    public Machine? Machine { get; set; }
    public ICollection<PriorityChange> PriorityChanges { get; set; } = new List<PriorityChange>();
}

public class QueueHistory
{
    public int Id { get; set; }
    public string TokenNumber { get; set; } = string.Empty;
    public string? RoomId { get; set; }
    public string Action { get; set; } = string.Empty;
    public string? PerformedBy { get; set; }
    public DateTime Timestamp { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}

public class PriorityChange
{
    public int Id { get; set; }
    public string TokenId { get; set; } = string.Empty;
    public string FromPriority { get; set; } = string.Empty;
    public string ToPriority { get; set; } = string.Empty;
    public string? Reason { get; set; }
    public string? ChangedBy { get; set; }
    public DateTime ChangedAt { get; set; } = DateTime.UtcNow;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public Token Token { get; set; } = null!;
}
