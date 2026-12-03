using Radiology.Domain.Enums;

namespace Radiology.Domain.Entities;

public class User
{
    public int Id { get; set; }
    public string EmployeeId { get; set; } = string.Empty;
    [System.ComponentModel.DataAnnotations.Schema.NotMapped]
    public string? DoctorId { get => EmployeeId; set { } }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public UserRole Role { get; set; } = UserRole.Radiologist;
    public string Department { get; set; } = "Radiology";
    public string? Phone { get; set; }
    public bool IsActive { get; set; } = true;
    public string? AssignedRoom { get; set; }
    public int? AverageScansPerDay { get; set; }
    public int? ScanCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    // Navigation properties
    public ICollection<RefreshToken> RefreshTokens { get; set; } = new List<RefreshToken>();
    public ICollection<LoginLog> LoginLogs { get; set; } = new List<LoginLog>();
    public ICollection<WorkLog> WorkLogs { get; set; } = new List<WorkLog>();
    public ICollection<BreakLog> BreakLogs { get; set; } = new List<BreakLog>();
    public ICollection<Notification> Notifications { get; set; } = new List<Notification>();
    
    /// <summary>
    /// Machine staff assignments where this user is assigned
    /// </summary>
    public ICollection<MachineStaffAssignment> MachineAssignments { get; set; } = new List<MachineStaffAssignment>();
}
