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

    [HttpPost("bio-break/start")]
    public async Task<ActionResult<ApiResponse<bool>>> StartBioBreak([FromBody] BioBreakDto dto)
    {
        var result = await _resourceService.StartBioBreakAsync(dto);
        return Ok(result);
    }

    [HttpPost("bio-break/end")]
    public async Task<ActionResult<ApiResponse<bool>>> EndBioBreak([FromQuery] string roomId)
    {
        var result = await _resourceService.EndBioBreakAsync(roomId);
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

    [HttpPost("set-lock")]
    public async Task<ActionResult<ApiResponse<bool>>> SetLock([FromQuery] string machineId, [FromBody] SetMachineLockDto dto)
    {
        var result = await _resourceService.SetMachineLockAsync(machineId, dto);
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
