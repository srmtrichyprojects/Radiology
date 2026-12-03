using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;

namespace Radiology.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class RoomsController : ControllerBase
{
    private readonly IResourceService _resourceService;

    public RoomsController(IResourceService resourceService)
    {
        _resourceService = resourceService;
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<RoomDto>>>> GetRooms()
    {
        var result = await _resourceService.GetRoomsAsync();
        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<RoomDto>>> GetRoomById(string id)
    {
        var result = await _resourceService.GetRoomByIdAsync(id);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost("reassign-doctor")]
    public async Task<ActionResult<ApiResponse<bool>>> ReassignDoctor([FromBody] ReassignDoctorDto dto)
    {
        var result = await _resourceService.ReassignRoomDoctorAsync(dto);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("bio-break/start")]
    public async Task<ActionResult<ApiResponse<bool>>> StartBioBreak([FromBody] BioBreakDto dto)
    {
        // Extract user ID from claims if authenticated
        int? userId = null;
        var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (!string.IsNullOrEmpty(userIdClaim) && int.TryParse(userIdClaim, out var parsedUserId))
        {
            userId = parsedUserId;
        }
        
        var result = await _resourceService.StartBioBreakAsync(dto, userId);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("bio-break/end")]
    public async Task<ActionResult<ApiResponse<bool>>> EndBioBreak([FromQuery] string roomId)
    {
        // Extract user ID from claims if authenticated
        int? userId = null;
        var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (!string.IsNullOrEmpty(userIdClaim) && int.TryParse(userIdClaim, out var parsedUserId))
        {
            userId = parsedUserId;
        }
        
        var result = await _resourceService.EndBioBreakAsync(roomId, userId);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("{roomId}/break-adjustments")]
    public async Task<ActionResult<ApiResponse<Dictionary<string, int>>>> GetBreakAdjustments(string roomId)
    {
        var result = await _resourceService.GetTokenBreakAdjustmentsAsync(roomId);
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class MachinesController : ControllerBase
{
    private readonly IResourceService _resourceService;

    public MachinesController(IResourceService resourceService)
    {
        _resourceService = resourceService;
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<MachineDto>>>> GetMachines()
    {
        var result = await _resourceService.GetMachinesAsync();
        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<MachineDto>>> GetMachineById(string id)
    {
        var result = await _resourceService.GetMachineByIdAsync(id);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("set-lock")]
    public async Task<ActionResult<ApiResponse<bool>>> SetLock([FromQuery] string machineId, [FromBody] SetMachineLockDto dto)
    {
        var result = await _resourceService.SetMachineLockAsync(machineId, dto);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpGet("lock-requests")]
    public async Task<ActionResult<ApiResponse<List<MachineLockRequestDto>>>> GetLockRequests()
    {
        var result = await _resourceService.GetMachineLockRequestsAsync();
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("request-lock")]
    public async Task<ActionResult<ApiResponse<MachineLockRequestDto>>> RequestLock([FromBody] CreateMachineLockRequestDto dto)
    {
        var result = await _resourceService.CreateMachineLockRequestAsync(dto);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("lock-requests/{id}/approve")]
    public async Task<ActionResult<ApiResponse<bool>>> ApproveLockRequest(string id, [FromQuery] string? adminName)
    {
        var result = await _resourceService.ApproveMachineLockRequestAsync(id, adminName ?? "Admin");
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("lock-requests/{id}/reject")]
    public async Task<ActionResult<ApiResponse<bool>>> RejectLockRequest(string id, [FromBody] RejectLockRequestDto? dto, [FromQuery] string? adminName)
    {
        var result = await _resourceService.RejectMachineLockRequestAsync(id, adminName ?? "Admin", dto?.Remarks);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    /// <summary>
    /// Assign staff to a machine (all 5 roles: Radiologist, Nurse, Technician, PGStudent, Intern)
    /// POST /api/machines/{machineId}/assign-staff
    /// </summary>
    [AllowAnonymous]
    [HttpPost("{machineId}/assign-staff")]
    public async Task<ActionResult<ApiResponse<bool>>> AssignStaff(
        string machineId,
        [FromBody] AssignStaffToMachineDto dto)
    {
        dto.MachineId = machineId; // Ensure consistency
        var result = await _resourceService.AssignStaffToMachineAsync(machineId, dto);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    /// <summary>
    /// Get staff assignments for a machine
    /// GET /api/machines/{machineId}/staff-assignments
    /// </summary>
    [AllowAnonymous]
    [HttpGet("{machineId}/staff-assignments")]
    public async Task<ActionResult<ApiResponse<MachineStaffDto>>> GetStaffAssignments(string machineId)
    {
        var result = await _resourceService.GetMachineStaffAssignmentsAsync(machineId);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    /// <summary>
    /// Remove a staff assignment by role
    /// DELETE /api/machines/{machineId}/staff-assignments/{role}
    /// </summary>
    [AllowAnonymous]
    [HttpDelete("{machineId}/staff-assignments/{role}")]
    public async Task<ActionResult<ApiResponse<bool>>> RemoveStaffAssignment(
        string machineId,
        string role)
    {
        var result = await _resourceService.RemoveStaffAssignmentAsync(machineId, role);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ModalitiesController : ControllerBase
{
    private readonly IResourceService _resourceService;

    public ModalitiesController(IResourceService resourceService)
    {
        _resourceService = resourceService;
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<ModalityDto>>>> GetModalities()
    {
        var result = await _resourceService.GetModalitiesAsync();
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ProtocolsController : ControllerBase
{
    private readonly IResourceService _resourceService;

    public ProtocolsController(IResourceService resourceService)
    {
        _resourceService = resourceService;
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<ProtocolDto>>>> GetProtocols([FromQuery] string? modalityId = null)
    {
        var result = await _resourceService.GetProtocolsAsync(modalityId);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<ProtocolDto>>> CreateProtocol([FromBody] ProtocolDto dto)
    {
        var result = await _resourceService.CreateProtocolAsync(dto);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPut("{id}/duration")]
    public async Task<ActionResult<ApiResponse<ProtocolDto>>> UpdateDuration(string id, [FromBody] int durationMinutes)
    {
        var result = await _resourceService.UpdateProtocolDurationAsync(id, durationMinutes);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }
}
