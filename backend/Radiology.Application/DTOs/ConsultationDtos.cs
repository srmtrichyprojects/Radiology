namespace Radiology.Application.DTOs;

// DTO for sending expert discussion request
public class SendDiscussionRequestDto
{
    public string FromDoctorId { get; set; } = string.Empty;
    public string FromDoctorName { get; set; } = string.Empty;
    public string FromRoomId { get; set; } = string.Empty;
    public string FromRoomName { get; set; } = string.Empty;
    public string ToDoctorId { get; set; } = string.Empty;
    public string ToDoctorName { get; set; } = string.Empty;
    public int PatientId { get; set; }
    public string TokenNumber { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string Protocol { get; set; } = string.Empty;
    public string? Notes { get; set; }
    
    // Phase 2 required fields
    public int RequestedDurationMinutes { get; set; }
    public int DutyCoverPersonId { get; set; }
    public string DutyCoverCategory { get; set; } = string.Empty;
}

// DTO for discussion timing information
public class DiscussionTimingDto
{
    public string RequestId { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime? StartedAt { get; set; }
    public DateTime? EndedAt { get; set; }
    public DateTime? ExpectedEndAt { get; set; }
    public int RequestedDurationMinutes { get; set; }
    public int ActualDurationMinutes { get; set; }
    public int ElapsedMinutes { get; set; }
    public int MinutesRemaining { get; set; }
}

// DTO for active discussion details
public class ActiveDiscussionDto
{
    public string RequestId { get; set; } = string.Empty;
    public string PatientName { get; set; } = string.Empty;
    public string TokenNumber { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty; // "requesting_doctor", "consulting_doctor", "duty_cover_person"
    public DateTime StartedAt { get; set; }
    public DateTime ExpectedEndAt { get; set; }
    public int RequestedDurationMinutes { get; set; }
    public int ElapsedMinutes { get; set; }
    public int MinutesRemaining { get; set; }
}

// DTO for active discussion response
public class ActiveDiscussionResponseDto
{
    public bool HasActiveDiscussion { get; set; }
    public ActiveDiscussionDto? ActiveDiscussion { get; set; }
}

// DTO for available staff (duty-cover or consulting doctor)
public class AvailableStaffDto
{
    public int UserId { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    public string FullName { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public bool IsAvailable { get; set; }
    public string? UnavailableReason { get; set; }
}

// DTO for duty-cover staff list response
public class DutyCoverStaffResponseDto
{
    public List<AvailableStaffDto> AvailableStaff { get; set; } = new();
}
