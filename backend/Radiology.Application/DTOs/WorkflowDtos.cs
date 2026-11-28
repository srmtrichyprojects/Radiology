using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class ConsultationRequestDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("type")]
    public string Type { get; set; } = "expert_discussion";

    [JsonPropertyName("fromDoctorId")]
    public string FromDoctorId { get; set; } = string.Empty;

    [JsonPropertyName("fromDoctorName")]
    public string FromDoctorName { get; set; } = string.Empty;

    [JsonPropertyName("fromRoomId")]
    public string FromRoomId { get; set; } = string.Empty;

    [JsonPropertyName("fromRoomName")]
    public string FromRoomName { get; set; } = string.Empty;

    [JsonPropertyName("toDoctorId")]
    public string ToDoctorId { get; set; } = string.Empty;

    [JsonPropertyName("toDoctorName")]
    public string ToDoctorName { get; set; } = string.Empty;

    [JsonPropertyName("patientId")]
    public int PatientId { get; set; }

    [JsonPropertyName("tokenNumber")]
    public string TokenNumber { get; set; } = string.Empty;

    [JsonPropertyName("patientName")]
    public string PatientName { get; set; } = string.Empty;

    [JsonPropertyName("protocol")]
    public string Protocol { get; set; } = string.Empty;

    [JsonPropertyName("notes")]
    public string Notes { get; set; } = string.Empty;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "pending";

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;

    [JsonPropertyName("timestampStr")]
    public string? TimestampStr { get; set; }

    [JsonPropertyName("reassignmentDetails")]
    public object? ReassignmentDetails { get; set; }
}

public class UpdateConsultationStatusDto
{
    public string Status { get; set; } = string.Empty;
}

public class ReassignDoctorRequestDto
{
    public string NewDoctorId { get; set; } = string.Empty;
    public string NewDoctorName { get; set; } = string.Empty;
}

public class WorkLogDto
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("date")]
    public string Date { get; set; } = string.Empty;

    [JsonPropertyName("doctorId")]
    public string DoctorId { get; set; } = string.Empty;

    [JsonPropertyName("doctorName")]
    public string DoctorName { get; set; } = string.Empty;

    [JsonPropertyName("loginTime")]
    public string LoginTime { get; set; } = string.Empty;

    [JsonPropertyName("logoutTime")]
    public string LogoutTime { get; set; } = "Active";

    [JsonPropertyName("workingMinutes")]
    public int WorkingMinutes { get; set; }

    [JsonPropertyName("patientsHandled")]
    public int PatientsHandled { get; set; }
}

public class AuditRowDto
{
    [JsonPropertyName("date")]
    public string Date { get; set; } = string.Empty;

    [JsonPropertyName("time")]
    public string Time { get; set; } = string.Empty;

    [JsonPropertyName("action")]
    public string Action { get; set; } = string.Empty;

    [JsonPropertyName("doctorName")]
    public string DoctorName { get; set; } = string.Empty;

    [JsonPropertyName("doctorId")]
    public string DoctorId { get; set; } = string.Empty;

    [JsonPropertyName("room")]
    public string Room { get; set; } = string.Empty;

    [JsonPropertyName("caseToken")]
    public string CaseToken { get; set; } = "–";

    [JsonPropertyName("targetSpecialist")]
    public string TargetSpecialist { get; set; } = "–";

    [JsonPropertyName("notes")]
    public string Notes { get; set; } = string.Empty;
}

public class NotificationDto
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("title")]
    public string Title { get; set; } = string.Empty;

    [JsonPropertyName("message")]
    public string Message { get; set; } = string.Empty;

    [JsonPropertyName("type")]
    public string Type { get; set; } = "info";

    [JsonPropertyName("isRead")]
    public bool IsRead { get; set; }

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;
}
