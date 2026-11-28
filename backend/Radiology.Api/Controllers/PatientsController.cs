using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;

namespace Radiology.Api.Controllers;

[Authorize]
[ApiController]
[Route("api/[controller]")]
public class PatientsController : ControllerBase
{
    private readonly IPatientService _patientService;

    public PatientsController(IPatientService patientService)
    {
        _patientService = patientService;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<PatientDto>>>> GetPatients([FromQuery] string? search = null)
    {
        var result = await _patientService.GetPatientsAsync(search);
        return Ok(result);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ApiResponse<PatientDto>>> GetPatientById(int id)
    {
        var result = await _patientService.GetPatientByIdAsync(id);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpGet("uhid/{uhid}")]
    public async Task<ActionResult<ApiResponse<PatientDto>>> GetPatientByUhid(string uhid)
    {
        var result = await _patientService.GetPatientByUhidAsync(uhid);
        if (!result.Success) return NotFound(result);
        return Ok(result);
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<PatientDto>>> CreatePatient([FromBody] CreatePatientDto dto)
    {
        var result = await _patientService.CreatePatientAsync(dto);
        if (!result.Success) return BadRequest(result);
        return CreatedAtAction(nameof(GetPatientById), new { id = result.Data!.Id }, result);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<ApiResponse<PatientDto>>> UpdatePatient(int id, [FromBody] CreatePatientDto dto)
    {
        var result = await _patientService.UpdatePatientAsync(id, dto);
        if (!result.Success) return BadRequest(result);
        return Ok(result);
    }
}
