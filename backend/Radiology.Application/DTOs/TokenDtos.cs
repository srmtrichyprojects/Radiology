using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class TokenDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("token_number")]
    public string TokenNumber { get; set; } = string.Empty;

    [JsonPropertyName("tokenNumber")]
    public string TokenNumberAlias => TokenNumber;

    [JsonPropertyName("patient_id")]
    public int PatientId { get; set; }

    [JsonPropertyName("patientId")]
    public int PatientIdAlias => PatientId;

    [JsonPropertyName("room_id")]
    public string? RoomId { get; set; }

    [JsonPropertyName("roomId")]
    public string? RoomIdAlias => RoomId;

    [JsonPropertyName("machine_id")]
    public string? MachineId { get; set; }

    [JsonPropertyName("machineId")]
    public string? MachineIdAlias => MachineId;

    [JsonPropertyName("modality_id")]
    public string? ModalityId { get; set; }

    [JsonPropertyName("modalityId")]
    public string? ModalityIdAlias => ModalityId;

    [JsonPropertyName("protocol_id")]
    public string? ProtocolId { get; set; }

    [JsonPropertyName("protocolId")]
    public string? ProtocolIdAlias => ProtocolId;

    [JsonPropertyName("doctor_id")]
    public string? DoctorId { get; set; }

    [JsonPropertyName("doctorId")]
    public string? DoctorIdAlias => DoctorId;

    [JsonPropertyName("doctorName")]
    public string? DoctorName { get; set; }

    [JsonPropertyName("priority")]
    public string Priority { get; set; } = "P3";

    [JsonPropertyName("status")]
    public string Status { get; set; } = "waiting";

    [JsonPropertyName("timeStarted")]
    public string? TimeStarted { get; set; }

    [JsonPropertyName("estimatedWait")]
    public string? EstimatedWait { get; set; }

    [JsonPropertyName("estimated_duration")]
    public string? EstimatedDuration { get; set; }

    [JsonPropertyName("estimatedDuration")]
    public string? EstimatedDurationAlias => EstimatedDuration;

    [JsonPropertyName("createdAt")]
    public string CreatedAt { get; set; } = string.Empty;

    [JsonPropertyName("created_at")]
    public string CreatedAtAlias => CreatedAt;

    [JsonPropertyName("scheduled_date")]
    public string? ScheduledDate { get; set; }

    [JsonPropertyName("scheduledDate")]
    public string? ScheduledDateAlias => ScheduledDate;

    [JsonPropertyName("sequence_date")]
    public string SequenceDate { get; set; } = string.Empty;

    [JsonPropertyName("sequenceDate")]
    public string SequenceDateAlias => SequenceDate;

    [JsonPropertyName("queue_entered_at")]
    public string? QueueEnteredAt { get; set; }

    [JsonPropertyName("queueEnteredAt")]
    public string? QueueEnteredAtAlias => QueueEnteredAt;

    // Nested relations for Angular components that access t.patient or t.patients, etc.
    [JsonPropertyName("patient")]
    public PatientDto? Patient { get; set; }

    [JsonPropertyName("patients")]
    public PatientDto? Patients => Patient;

    [JsonPropertyName("rooms")]
    public RoomDto? Room { get; set; }

    [JsonPropertyName("room")]
    public RoomDto? RoomAlias => Room;

    [JsonPropertyName("machines")]
    public MachineDto? Machine { get; set; }

    [JsonPropertyName("machine")]
    public MachineDto? MachineAlias => Machine;

    [JsonPropertyName("protocols")]
    public ProtocolDto? Protocol { get; set; }

    [JsonPropertyName("protocol")]
    public ProtocolDto? ProtocolAlias => Protocol;
}

public class GenerateTokenRequestDto
{
    public string? Uhid { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public int? Age { get; set; }
    public string? Gender { get; set; }
    public string? Mobile { get; set; }
    public string? Email { get; set; }
    public string ModalityId { get; set; } = string.Empty;
    public string ProtocolId { get; set; } = string.Empty;
    public string Priority { get; set; } = "P3";
    public int? Duration { get; set; }
    public string? EstimatedDuration { get; set; }
    public string? ScheduledDate { get; set; }
    public string? BillNumber { get; set; }
    public string? PatientSource { get; set; } = "Outpatient (OP)";
    public string? Mobility { get; set; } = "Ambulatory";
    public string? ReferringDoctor { get; set; }
    public string? ClinicalNotes { get; set; }
}

public class CallPatientDto
{
    public string TokenId { get; set; } = string.Empty;
    public string RoomId { get; set; } = string.Empty;
}

public class TokenActionDto
{
    public string TokenId { get; set; } = string.Empty;
}

public class UpdatePriorityDto
{
    public string TokenId { get; set; } = string.Empty;
    public string Priority { get; set; } = "P3";
    public string? Reason { get; set; }
}

public class TransferQueueDto
{
    public List<string> TokenIds { get; set; } = new List<string>();
    public string DestinationRoomId { get; set; } = string.Empty;
}

public class SwapRoomDto
{
    public string TokenId { get; set; } = string.Empty;
    public string NewRoomId { get; set; } = string.Empty;
}

public class EmergencySwapDto
{
    public string EmergencyTokenId { get; set; } = string.Empty;
    public string RoomId { get; set; } = string.Empty;
}
