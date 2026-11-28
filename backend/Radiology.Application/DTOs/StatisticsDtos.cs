using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class AdminMetricsDto
{
    [JsonPropertyName("patientsToday")]
    public int PatientsToday { get; set; }

    [JsonPropertyName("activeRooms")]
    public int ActiveRooms { get; set; }

    [JsonPropertyName("activeMachines")]
    public int ActiveMachines { get; set; }

    [JsonPropertyName("activeRadiologists")]
    public int ActiveRadiologists { get; set; }

    [JsonPropertyName("emergencyCases")]
    public int EmergencyCases { get; set; }

    [JsonPropertyName("patientsWaiting")]
    public int PatientsWaiting { get; set; }
}

public class DateBoundsDto
{
    [JsonPropertyName("minDate")]
    public string MinDate { get; set; } = "2026-10-09";

    [JsonPropertyName("maxDate")]
    public string MaxDate { get; set; } = DateTime.UtcNow.ToString("yyyy-MM-dd");
}

public class RegistrationMetricsDto
{
    [JsonPropertyName("total")]
    public int Total { get; set; }

    [JsonPropertyName("completed")]
    public int Completed { get; set; }

    [JsonPropertyName("emergency")]
    public int Emergency { get; set; }

    [JsonPropertyName("noshow")]
    public int Noshow { get; set; }

    [JsonPropertyName("completedPercent")]
    public int CompletedPercent { get; set; }

    [JsonPropertyName("emergencyPercent")]
    public int EmergencyPercent { get; set; }

    [JsonPropertyName("noshowPercent")]
    public int NoshowPercent { get; set; }
}

public class DailyRowDto
{
    [JsonPropertyName("date")]
    public string Date { get; set; } = string.Empty;

    [JsonPropertyName("total")]
    public int Total { get; set; }

    [JsonPropertyName("completed")]
    public int Completed { get; set; }

    [JsonPropertyName("emergency")]
    public int Emergency { get; set; }

    [JsonPropertyName("noshow")]
    public int Noshow { get; set; }
}

public class ModalityDistributionItemDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("color")]
    public string Color { get; set; } = string.Empty;

    [JsonPropertyName("count")]
    public int Count { get; set; }

    [JsonPropertyName("percentage")]
    public int Percentage { get; set; }
}

public class ModalityDistributionResultDto
{
    [JsonPropertyName("total")]
    public int Total { get; set; }

    [JsonPropertyName("items")]
    public List<ModalityDistributionItemDto> Items { get; set; } = new List<ModalityDistributionItemDto>();
}

public class PatientPortalTrackingDto
{
    [JsonPropertyName("tokenId")]
    public string TokenId { get; set; } = string.Empty;

    [JsonPropertyName("tokenNumber")]
    public string TokenNumber { get; set; } = string.Empty;

    [JsonPropertyName("patientName")]
    public string PatientName { get; set; } = string.Empty;

    [JsonPropertyName("uhid")]
    public string? Uhid { get; set; }

    [JsonPropertyName("age")]
    public int? Age { get; set; }

    [JsonPropertyName("gender")]
    public string? Gender { get; set; }

    [JsonPropertyName("modality")]
    public string Modality { get; set; } = string.Empty;

    [JsonPropertyName("roomName")]
    public string RoomName { get; set; } = string.Empty;

    [JsonPropertyName("machineName")]
    public string? MachineName { get; set; }

    [JsonPropertyName("status")]
    public string Status { get; set; } = "waiting";

    [JsonPropertyName("queuePosition")]
    public int QueuePosition { get; set; }

    [JsonPropertyName("patientsAhead")]
    public int PatientsAhead { get; set; }

    [JsonPropertyName("patientSource")]
    public string? PatientSource { get; set; } = "Outpatient (OP)";

    [JsonPropertyName("mobility")]
    public string? Mobility { get; set; } = "Ambulatory";

    [JsonPropertyName("estimatedWait")]
    public string EstimatedWait { get; set; } = "15 min";

    [JsonPropertyName("priority")]
    public string Priority { get; set; } = "P3";

    [JsonPropertyName("protocol")]
    public string Protocol { get; set; } = string.Empty;

    [JsonPropertyName("doctorName")]
    public string? DoctorName { get; set; }

    [JsonPropertyName("scheduledDate")]
    public string? ScheduledDate { get; set; }

    [JsonPropertyName("createdAt")]
    public string? CreatedAt { get; set; }

    [JsonPropertyName("timeStarted")]
    public string? TimeStarted { get; set; }
}
