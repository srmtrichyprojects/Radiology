using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

/// <summary>
/// Individual staff assignment detail
/// </summary>
public class MachineStaffAssignmentDto
{
    [JsonPropertyName("id")]
    public int Id { get; set; }
    
    [JsonPropertyName("machineId")]
    public string MachineId { get; set; } = string.Empty;
    
    [JsonPropertyName("userId")]
    public int UserId { get; set; }
    
    [JsonPropertyName("userName")]
    public string UserName { get; set; } = string.Empty;
    
    [JsonPropertyName("role")]
    public string Role { get; set; } = string.Empty;
    
    [JsonPropertyName("assignedAt")]
    public DateTime AssignedAt { get; set; }
    
    [JsonPropertyName("assignedBy")]
    public string? AssignedBy { get; set; }
}

/// <summary>
/// Request DTO for assigning staff to a machine
/// All fields optional - null removes assignment for that role
/// </summary>
public class AssignStaffToMachineDto
{
    [JsonPropertyName("machineId")]
    public string MachineId { get; set; } = string.Empty;
    
    [JsonPropertyName("radiologistId")]
    public int? RadiologistId { get; set; }
    
    [JsonPropertyName("nurseId")]
    public int? NurseId { get; set; }
    
    [JsonPropertyName("technicianId")]
    public int? TechnicianId { get; set; }
    
    [JsonPropertyName("pgStudentId")]
    public int? PGStudentId { get; set; }
    
    [JsonPropertyName("internId")]
    public int? InternId { get; set; }
    
    [JsonPropertyName("assignedBy")]
    public string? AssignedBy { get; set; }
}

/// <summary>
/// Response DTO with all 5 staff assignments for a machine
/// </summary>
public class MachineStaffDto
{
    [JsonPropertyName("radiologistId")]
    public int? RadiologistId { get; set; }
    
    [JsonPropertyName("radiologistName")]
    public string? RadiologistName { get; set; }
    
    [JsonPropertyName("nurseId")]
    public int? NurseId { get; set; }
    
    [JsonPropertyName("nurseName")]
    public string? NurseName { get; set; }
    
    [JsonPropertyName("technicianId")]
    public int? TechnicianId { get; set; }
    
    [JsonPropertyName("technicianName")]
    public string? TechnicianName { get; set; }
    
    [JsonPropertyName("pgStudentId")]
    public int? PGStudentId { get; set; }
    
    [JsonPropertyName("pgStudentName")]
    public string? PGStudentName { get; set; }
    
    [JsonPropertyName("internId")]
    public int? InternId { get; set; }
    
    [JsonPropertyName("internName")]
    public string? InternName { get; set; }
}
