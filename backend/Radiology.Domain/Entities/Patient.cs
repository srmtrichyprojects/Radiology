namespace Radiology.Domain.Entities;

public class Patient
{
    public int Id { get; set; }
    public string Uhid { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public int? Age { get; set; }
    public string? Gender { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? PatientSource { get; set; } = "Outpatient (OP)";
    public string? Mobility { get; set; } = "Ambulatory";
    public string? ReferringDoctor { get; set; }
    public string? PurposeOfScan { get; set; }
    public string? SuspectedPathology { get; set; }
    public string? ClinicalNotes { get; set; }
    public string? Priority { get; set; }
    public string? ScheduledDate { get; set; }
    public string? BillNumber { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public ICollection<Token> Tokens { get; set; } = new List<Token>();
}
