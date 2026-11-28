using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class UserDto
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("employee_id")]
    public string EmployeeId { get; set; } = string.Empty;

    [JsonPropertyName("employeeId")]
    public string EmployeeIdAlias => EmployeeId;

    [JsonPropertyName("doctorId")]
    public string? DoctorId { get; set; }

    [JsonPropertyName("doctorName")]
    public string? DoctorName { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("email")]
    public string Email { get; set; } = string.Empty;

    [JsonPropertyName("role")]
    public string Role { get; set; } = string.Empty;

    [JsonPropertyName("department")]
    public string Department { get; set; } = "Radiology";

    [JsonPropertyName("phone")]
    public string? Phone { get; set; }

    [JsonPropertyName("phone_number")]
    public string? PhoneNumber => Phone;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "active";

    [JsonPropertyName("is_active")]
    public bool IsActive { get; set; } = true;

    [JsonPropertyName("active")]
    public bool Active => IsActive;

    [JsonPropertyName("average_scans_per_day")]
    public int? AverageScansPerDay { get; set; }

    [JsonPropertyName("averageScansPerDay")]
    public int? AverageScansPerDayAlias => AverageScansPerDay;

    [JsonPropertyName("scanCount")]
    public int? ScanCount => AverageScansPerDay;

    [JsonPropertyName("assignedRoom")]
    public string? AssignedRoom { get; set; }

    [JsonPropertyName("loginLogId")]
    public int? LoginLogId { get; set; }

    [JsonPropertyName("authProvider")]
    public string AuthProvider { get; set; } = "api";
}

public class CreateUserDto
{
    public string? EmployeeId { get; set; }
    public string? DoctorId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Password { get; set; }
    public string Role { get; set; } = "Radiologist";
    public string? Department { get; set; }
    public string? Phone { get; set; }
    public int? AverageScansPerDay { get; set; }
    public string? AssignedRoom { get; set; }
}

public class UpdateUserDto
{
    public string? Name { get; set; }
    public string? Email { get; set; }
    public string? Role { get; set; }
    public string? Department { get; set; }
    public string? Phone { get; set; }
    public string? PhoneNumber { get; set; }
    public bool? IsActive { get; set; }
    public bool? Active { get; set; }
    public string? Status { get; set; }
    public int? AverageScansPerDay { get; set; }
    public int? ScanCount { get; set; }
    public string? AssignedRoom { get; set; }
    public string? Password { get; set; }
}
