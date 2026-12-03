using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;

namespace Radiology.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class TokensController : ControllerBase
{
    private readonly ITokenService _tokenService;

    public TokensController(ITokenService tokenService)
    {
        _tokenService = tokenService;
    }

    [AllowAnonymous]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> GetTokens(
        [FromQuery] string? date = null,
        [FromQuery] string? roomId = null,
        [FromQuery] string? status = null)
    {
        var result = await _tokenService.GetAllTokensAsync(date, roomId, status);
        return Ok(result);
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> GetTokenById(string id)
    {
        var result = await _tokenService.GetTokenByIdAsync(id);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpGet("number/{tokenNumber}")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> GetTokenByNumber(string tokenNumber)
    {
        var result = await _tokenService.GetTokenByNumberAsync(tokenNumber);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("generate")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> GenerateToken([FromBody] GenerateTokenRequestDto request)
    {
        var result = await _tokenService.GenerateTokenAsync(request);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }

    [HttpGet("scheduled")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> GetScheduled([FromQuery] string? date = null)
    {
        var result = await _tokenService.GetScheduledTokensAsync(date);
        return Ok(result);
    }

    [HttpPost("{id}/checkin")]
    public async Task<ActionResult<ApiResponse<TokenDto>>> CheckIn(string id)
    {
        var result = await _tokenService.CheckInScheduledTokenAsync(id);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class QueueController : ControllerBase
{
    private readonly IQueueService _queueService;

    public QueueController(IQueueService queueService)
    {
        _queueService = queueService;
    }

    [HttpPost("call")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> CallPatient([FromBody] CallPatientDto dto)
    {
        var result = await _queueService.CallPatientAsync(dto);
        return Ok(result);
    }

    [HttpPost("start-scan")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> StartScan([FromBody] TokenActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TokenId))
        {
            return BadRequest(ApiResponse<List<TokenDto>>.Fail("TokenId is required."));
        }
        var result = await _queueService.StartScanAsync(dto.TokenId);
        return Ok(result);
    }

    [HttpPost("complete-scan")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> CompleteScan([FromBody] TokenActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TokenId))
        {
            return BadRequest(ApiResponse<List<TokenDto>>.Fail("TokenId is required."));
        }
        
        // Extract user ID from claims to track which radiologist completed this scan
        int? userId = null;
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!string.IsNullOrEmpty(userIdClaim) && int.TryParse(userIdClaim, out var parsedUserId))
        {
            userId = parsedUserId;
        }
        
        var result = await _queueService.CompleteScanAsync(dto.TokenId, userId);
        return Ok(result);
    }

    [HttpPost("no-show")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> MarkNoShow([FromBody] TokenActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TokenId))
        {
            return BadRequest(ApiResponse<List<TokenDto>>.Fail("TokenId is required."));
        }
        var result = await _queueService.MarkNoShowAsync(dto.TokenId);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("set-priority")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> SetPriority([FromBody] UpdatePriorityDto dto)
    {
        var changedBy = User.FindFirstValue(ClaimTypes.Name) ?? "Staff";
        var result = await _queueService.SetPriorityAsync(dto, changedBy);
        return Ok(result);
    }

    [AllowAnonymous]
    [HttpPost("transfer")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> TransferQueue([FromBody] TransferQueueDto dto)
    {
        var changedBy = User.FindFirstValue(ClaimTypes.Name) ?? "Queue Control Staff";
        var result = await _queueService.TransferQueueAsync(dto, changedBy);
        return Ok(result);
    }

    [HttpPost("swap-room")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> SwapRoom([FromBody] SwapRoomDto dto)
    {
        var result = await _queueService.SwapRoomAsync(dto);
        return Ok(result);
    }

    [HttpPost("emergency-swap")]
    public async Task<ActionResult<ApiResponse<List<TokenDto>>>> EmergencySwap([FromBody] EmergencySwapDto dto)
    {
        var result = await _queueService.EmergencySwapAsync(dto);
        return Ok(result);
    }

    [HttpPost("reset-stale-token")]
    public async Task<ActionResult<ApiResponse<string>>> ResetStaleToken([FromBody] TokenActionDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.TokenId))
        {
            return BadRequest(ApiResponse<string>.Fail("TokenId is required."));
        }
        var result = await _queueService.ResetStaleTokenAsync(dto.TokenId);
        return Ok(result);
    }
}
