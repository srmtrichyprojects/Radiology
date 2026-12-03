using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;

namespace Radiology.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class ConsultationsController : ControllerBase
{
    private readonly IConsultationService _consultationService;
    private readonly ILogger<ConsultationsController> _logger;

    public ConsultationsController(
        IConsultationService consultationService,
        ILogger<ConsultationsController> logger)
    {
        _consultationService = consultationService;
        _logger = logger;
    }

    // Legacy endpoints
    [AllowAnonymous]
    [HttpGet("doctor/{doctorId}")]
    public async Task<ActionResult<ApiResponse<List<ConsultationRequestDto>>>> GetForDoctor(string doctorId)
    {
        var result = await _consultationService.GetRequestsForDoctorAsync(doctorId);
        return Ok(result);
    }

    [HttpPost("send-legacy")]
    public async Task<ActionResult<ApiResponse<ConsultationRequestDto>>> SendLegacy([FromBody] ConsultationRequestDto dto)
    {
        var result = await _consultationService.SendRequestAsync(dto);
        return Ok(result);
    }

    [HttpPut("{requestId}/status")]
    public async Task<ActionResult<ApiResponse<bool>>> UpdateStatus(string requestId, [FromBody] UpdateConsultationStatusDto dto)
    {
        var result = await _consultationService.UpdateStatusAsync(requestId, dto.Status);
        return Ok(result);
    }

    [HttpPost("{requestId}/reassign")]
    public async Task<ActionResult<ApiResponse<bool>>> Reassign(string requestId, [FromBody] ReassignDoctorRequestDto dto)
    {
        var result = await _consultationService.ReassignDoctorAsync(requestId, dto.NewDoctorId, dto.NewDoctorName);
        return Ok(result);
    }

    // ===== PHASE 2 ENDPOINTS =====

    /// <summary>
    /// Get available duty-cover staff by category
    /// </summary>
    [HttpGet("duty-cover")]
    public async Task<IActionResult> GetDutyCoverStaff(
        [FromQuery] string category,
        [FromQuery] int excludeUserId)
    {
        var result = await _consultationService.GetDutyCoverStaffAsync(category, excludeUserId);

        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// Send expert discussion request (Phase 2)
    /// </summary>
    [HttpPost("send")]
    public async Task<IActionResult> SendExpertDiscussionRequest([FromBody] SendDiscussionRequestDto dto)
    {
        var result = await _consultationService.SendExpertDiscussionRequestAsync(dto);

        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// Start discussion (transition: Accepted → InConsultation)
    /// Only consulting doctor can start
    /// </summary>
    [HttpPost("{requestId}/start")]
    public async Task<IActionResult> StartDiscussion(string requestId)
    {
        var result = await _consultationService.StartDiscussionAsync(requestId, User);

        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// End discussion (transition: InConsultation → Completed)
    /// Either consulting doctor OR duty-cover person can end
    /// </summary>
    [HttpPost("{requestId}/end")]
    public async Task<IActionResult> EndDiscussion(string requestId)
    {
        var result = await _consultationService.EndDiscussionAsync(requestId, User);

        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }

    /// <summary>
    /// Get active discussion for current user (any role) - derives user ID from authentication claims
    /// </summary>
    [HttpGet("active")]
    public async Task<IActionResult> GetActiveDiscussion()
    {
        var result = await _consultationService.GetActiveDiscussionAsync(User);

        if (!result.Success)
            return BadRequest(result);

        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class StatisticsController : ControllerBase
{
    private readonly IStatisticsService _statisticsService;

    public StatisticsController(IStatisticsService statisticsService)
    {
        _statisticsService = statisticsService;
    }

    [HttpGet("admin-metrics")]
    public async Task<ActionResult<ApiResponse<AdminMetricsDto>>> GetAdminMetricsDirect()
    {
        var result = await _statisticsService.GetAdminMetricsAsync();
        return Ok(result);
    }

    [HttpGet("date-bounds")]
    public async Task<ActionResult<ApiResponse<DateBoundsDto>>> GetDateBounds()
    {
        var result = await _statisticsService.GetDateBoundsAsync();
        return Ok(result);
    }

    [HttpGet("metrics")]
    public async Task<ActionResult<ApiResponse<RegistrationMetricsDto>>> GetRegistrationMetrics([FromQuery] string? fromDate = null, [FromQuery] string? toDate = null)
    {
        var result = await _statisticsService.GetRegistrationMetricsAsync(fromDate, toDate);
        return Ok(result);
    }

    [HttpGet("daily")]
    public async Task<ActionResult<ApiResponse<List<DailyRowDto>>>> GetDailyData([FromQuery] string? fromDate = null, [FromQuery] string? toDate = null)
    {
        var result = await _statisticsService.GetDailyRegistrationDataAsync(fromDate, toDate);
        return Ok(result);
    }

    [HttpGet("modalities")]
    public async Task<ActionResult<ApiResponse<ModalityDistributionResultDto>>> GetModalityDistribution([FromQuery] string? fromDate = null, [FromQuery] string? toDate = null)
    {
        var result = await _statisticsService.GetModalityDistributionAsync(fromDate, toDate);
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class AdminController : ControllerBase
{
    private readonly IStatisticsService _statisticsService;

    public AdminController(IStatisticsService statisticsService)
    {
        _statisticsService = statisticsService;
    }

    [AllowAnonymous]
    [HttpGet("metrics")]
    public async Task<ActionResult<ApiResponse<AdminMetricsDto>>> GetAdminMetrics()
    {
        var result = await _statisticsService.GetAdminMetricsAsync();
        return Ok(result);
    }
}

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class WorkLogsController : ControllerBase
{
    private readonly IWorkLogService _workLogService;

    public WorkLogsController(IWorkLogService workLogService)
    {
        _workLogService = workLogService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<WorkLogDto>>>> GetDutyLogs([FromQuery] string? doctorId = null)
    {
        var result = await _workLogService.GetStaffDutyLogsAsync(doctorId);
        return Ok(result);
    }

    [HttpGet("audit")]
    public async Task<ActionResult<ApiResponse<List<AuditRowDto>>>> GetAuditLogs(
        [FromQuery] string? doctorId = null,
        [FromQuery] string? category = null,
        [FromQuery] string? search = null)
    {
        var result = await _workLogService.GetAuditLogsAsync(doctorId, category, search);
        return Ok(result);
    }
}

[AllowAnonymous]
[ApiController]
[Route("api/patient-portal")]
public class PatientPortalController : ControllerBase
{
    private readonly IPatientPortalService _portalService;

    public PatientPortalController(IPatientPortalService portalService)
    {
        _portalService = portalService;
    }

    [HttpGet("track/{tokenNumber}")]
    public async Task<ActionResult<ApiResponse<PatientPortalTrackingDto>>> Track(string tokenNumber)
    {
        var result = await _portalService.TrackPatientAsync(tokenNumber);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }
}
