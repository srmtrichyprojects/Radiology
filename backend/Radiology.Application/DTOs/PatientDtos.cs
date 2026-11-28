using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class PatientDto
{
    [JsonPropertyName("id")]
    public int Id { get; set; }

    [JsonPropertyName("uhid")]
    public string Uhid { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("age")]
    public int? Age { get; set; }

    [JsonPropertyName("gender")]
    public string? Gender { get; set; }

    [JsonPropertyName("mobile")]
    public string? Mobile { get; set; }

    [JsonPropertyName("email")]
    public string? Email { get; set; }

    [JsonPropertyName("address")]
    public string? Address { get; set; }

    [JsonPropertyName("patientSource")]
    public string? PatientSource { get; set; }

    [JsonPropertyName("mobility")]
    public string? Mobility { get; set; }

    [JsonPropertyName("referringDoctor")]
    public string? ReferringDoctor { get; set; }

    [JsonPropertyName("purposeOfScan")]
    public string? PurposeOfScan { get; set; }

    [JsonPropertyName("suspectedPathology")]
    public string? SuspectedPathology { get; set; }

    [JsonPropertyName("clinicalNotes")]
    public string? ClinicalNotes { get; set; }

    [JsonPropertyName("priority")]
    public string? Priority { get; set; }

    [JsonPropertyName("scheduledDate")]
    public string? ScheduledDate { get; set; }

    [JsonPropertyName("billNumber")]
    public string? BillNumber { get; set; }

    [JsonPropertyName("tokenNumber")]
    public string? TokenNumber { get; set; }
}

public class CreatePatientDto
{
    public string? Uhid { get; set; }
    public string Name { get; set; } = string.Empty;
    public int? Age { get; set; }
    public string? Gender { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public string? Address { get; set; }
    public string? PatientSource { get; set; }
    public string? Mobility { get; set; }
    public string? ReferringDoctor { get; set; }
    public string? PurposeOfScan { get; set; }
    public string? SuspectedPathology { get; set; }
    public string? ClinicalNotes { get; set; }
    public string? Priority { get; set; }
    public string? ScheduledDate { get; set; }
    public string? BillNumber { get; set; }
}
