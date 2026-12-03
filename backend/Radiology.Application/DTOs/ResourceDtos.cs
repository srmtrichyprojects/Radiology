using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class RoomDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("modality")]
    public string Modality { get; set; } = string.Empty;

    [JsonPropertyName("modality_id")]
    public string ModalityId => Modality;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "available";

    [JsonPropertyName("radiologist")]
    public string? Radiologist { get; set; }

    [JsonPropertyName("radiologist_id")]
    public int? RadiologistId { get; set; }

    [JsonPropertyName("approvalStatus")]
    public string? ApprovalStatus { get; set; }

    [JsonPropertyName("blockReason")]
    public string? BlockReason { get; set; }

    [JsonPropertyName("onBreak")]
    public bool OnBreak { get; set; }
}

public class MachineDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("modality")]
    public string Modality { get; set; } = string.Empty;

    [JsonPropertyName("room")]
    public string Room { get; set; } = string.Empty;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "active";

    [JsonPropertyName("doctor")]
    public string? Doctor { get; set; }

    [JsonPropertyName("nurse")]
    public string? Nurse { get; set; }

    [JsonPropertyName("assistant")]
    public string? Assistant { get; set; }

    [JsonPropertyName("maxPatients")]
    public int MaxPatients { get; set; }

    [JsonPropertyName("queueCapacity")]
    public int QueueCapacity { get; set; }

    [JsonPropertyName("approvalStatus")]
    public string? ApprovalStatus { get; set; }

    [JsonPropertyName("lockReason")]
    public string? LockReason { get; set; }
    
    /// <summary>
    /// Staff assignments via normalized junction table (source of truth)
    /// </summary>
    [JsonPropertyName("staffAssignments")]
    public MachineStaffDto? StaffAssignments { get; set; }
}

public class ModalityDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("color")]
    public string? Color { get; set; }

    [JsonPropertyName("protocols")]
    public List<ProtocolDto>? Protocols { get; set; }
}

public class ProtocolDto
{
    [JsonPropertyName("id")]
    public string Id { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("duration")]
    public int Duration { get; set; }

    [JsonPropertyName("modality_id")]
    public string? ModalityId { get; set; }

    [JsonPropertyName("protocolId")]
    public string? ProtocolCode { get; set; }
}

public class ReassignDoctorDto
{
    public string RoomId { get; set; } = string.Empty;
    public string NewDoctorId { get; set; } = string.Empty;
    public string NewDoctorName { get; set; } = string.Empty;
}

public class BioBreakDto
{
    public string RoomId { get; set; } = string.Empty;
    public string? DoctorName { get; set; }
    public int BreakMinutes { get; set; } = 15;
}

public class SetMachineLockDto
{
    public bool Locked { get; set; }
    public string? Reason { get; set; }
    public string? RequestedBy { get; set; }
}

public class MachineLockRequestDto
{
    [JsonPropertyName("reqId")]
    public string ReqId { get; set; } = string.Empty;

    [JsonPropertyName("machineId")]
    public string MachineId { get; set; } = string.Empty;

    [JsonPropertyName("name")]
    public string Name { get; set; } = string.Empty;

    [JsonPropertyName("request")]
    public string Request { get; set; } = "Lock";

    [JsonPropertyName("reason")]
    public string Reason { get; set; } = string.Empty;

    [JsonPropertyName("requestedBy")]
    public string RequestedBy { get; set; } = "HOD";

    [JsonPropertyName("requestedDate")]
    public string RequestedDate { get; set; } = string.Empty;

    [JsonPropertyName("status")]
    public string Status { get; set; } = "Pending Approval";

    [JsonPropertyName("remarks")]
    public string Remarks { get; set; } = "-";
}

public class CreateMachineLockRequestDto
{
    public string MachineId { get; set; } = string.Empty;
    public string? MachineName { get; set; }
    public string Reason { get; set; } = string.Empty;
    public string? RequestedBy { get; set; }
}

public class RejectLockRequestDto
{
    public string? Remarks { get; set; }
}
