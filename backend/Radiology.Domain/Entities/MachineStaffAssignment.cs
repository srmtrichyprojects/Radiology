namespace Radiology.Domain.Entities;

/// <summary>
/// Junction table for machine staff assignments.
/// Stores actual User IDs for 5 independent roles: Radiologist, Nurse, Technician, PGStudent, Intern.
/// Enforces UNIQUE(MachineId, Role) to prevent duplicate assignments per role.
/// </summary>
public class MachineStaffAssignment
{
    public int Id { get; set; }
    
    /// <summary>
    /// Foreign key to Machine. CASCADE delete removes assignments when machine deleted.
    /// </summary>
    public string MachineId { get; set; } = string.Empty;
    
    /// <summary>
    /// Foreign key to User. CASCADE delete removes assignments when user deleted.
    /// Must reference an active user with matching role.
    /// </summary>
    public int UserId { get; set; }
    
    /// <summary>
    /// Role: Radiologist, Nurse, Technician, PGStudent, Intern
    /// Must match User.Role (except Radiologist accepts HOD).
    /// Unique per MachineId.
    /// </summary>
    public string Role { get; set; } = string.Empty;
    
    /// <summary>
    /// When this assignment was made
    /// </summary>
    public DateTime AssignedAt { get; set; } = DateTime.UtcNow;
    
    /// <summary>
    /// Who made this assignment (Admin or HOD name)
    /// </summary>
    public string? AssignedBy { get; set; }
    
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }
    
    // Navigation properties
    public Machine? Machine { get; set; }
    public User? User { get; set; }
}
