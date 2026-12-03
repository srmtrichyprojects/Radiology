using Radiology.Domain.Enums;

namespace Radiology.Domain.Entities;

public class WorkLog
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public string? DoctorId { get; set; }
    public string? DoctorName { get; set; }
    public string? Name { get; set; }
    public string? Role { get; set; }
    public string? Date { get; set; }
    public string? Shift { get; set; }
    public string? StartTime { get; set; }
    public string? EndTime { get; set; }
    public string? LoginTime { get; set; }
    public string? LogoutTime { get; set; }
    public double? TotalHours { get; set; }
    public int? PatientsScanned { get; set; }
    public int? BreakMinutes { get; set; }
    public double? AverageScanMinutes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public User? User { get; set; }
}

public class BreakLog
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public string? RoomId { get; set; }
    public DateTime? BreakStart { get; set; }
    public DateTime? BreakEnd { get; set; }
    public string? Reason { get; set; }
    public int? DurationMinutes { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public User User { get; set; } = null!;
}

public class ConsultationRequest
{
    public string Id { get; set; } = string.Empty; // e.g. req-001
    public string Type { get; set; } = "expert_discussion";
    public string FromDoctorId { get; set; } = string.Empty;
    public string FromDoctorName { get; set; } = string.Empty;
    public string FromRoomId { get; set; } = string.Empty;
    public string FromRoomName { get; set; } = string.Empty;
    public string ToDoctorId { get; set; } = string.Empty;
    public string ToDoctorName { get; set; } = string.Empty;
    
    // ✅ NEW PHASE 2 FIELDS
    public int? DutyCoverPersonId { get; set; } // Required: User.Id of duty-cover person
    public string? DutyCoverCategory { get; set; } // Radiologist, PGStudent, UGStudent, Intern
    public int? RequestedDurationMinutes { get; set; } // 5-60 minutes, persisted in /send
    public DateTime? StartedAt { get; set; } // Set when discussion starts (InConsultation)
    public DateTime? EndedAt { get; set; } // Set when discussion ends (Completed)
    
    public int PatientId { get; set; }
    public string TokenNumber { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string Protocol { get; set; } = string.Empty;
    public string Notes { get; set; } = string.Empty;
    public DiscussionStatus Status { get; set; } = DiscussionStatus.Pending;
    public string? TimestampStr { get; set; }
    public string? ReassignmentDetails { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}

public class Notification
{
    public string Id { get; set; } = Guid.NewGuid().ToString();
    public string? RoomId { get; set; }
    public string Type { get; set; } = "info"; // info, alert, consultation, emergency
    public string Message { get; set; } = string.Empty;
    public string? Time { get; set; }
    public bool IsRead { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
}

public class TokenBreakAdjustment
{
    public int Id { get; set; }
    public string TokenId { get; set; } = string.Empty;
    public int BreakLogId { get; set; }
    public int AdjustmentMinutes { get; set; } = 15;
    public DateTime AppliedAt { get; set; } = DateTime.UtcNow;
    
    // Navigation properties
    public Token Token { get; set; } = null!;
    public BreakLog BreakLog { get; set; } = null!;
}

// ✅ PHASE 2: Active Discussion Assignment (normalized table for cross-role uniqueness)
public class ActiveDiscussionAssignment
{
    public int Id { get; set; }
    public string ConsultationRequestId { get; set; } = string.Empty;
    public int UserId { get; set; }
    public string Role { get; set; } = string.Empty; // "requesting_doctor", "consulting_doctor", "duty_cover_person"
    public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
    
    // Navigation properties
    public ConsultationRequest ConsultationRequest { get; set; } = null!;
    public User User { get; set; } = null!;
}
