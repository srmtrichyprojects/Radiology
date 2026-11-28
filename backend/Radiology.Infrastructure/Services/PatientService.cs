using Microsoft.EntityFrameworkCore;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class PatientService : IPatientService
{
    private readonly RadiologyDbContext _db;

    public PatientService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<List<PatientDto>>> GetPatientsAsync(string? search = null)
    {
        var query = _db.Patients.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(p =>
                p.Name.ToLower().Contains(s) ||
                p.Uhid.ToLower().Contains(s) ||
                (p.Mobile != null && p.Mobile.Contains(s))
            );
        }

        var patients = await query.OrderByDescending(p => p.Id).ToListAsync();
        var dtos = patients.Select(MapToDto).ToList();
        return ApiResponse<List<PatientDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<PatientDto>> GetPatientByIdAsync(int id)
    {
        var patient = await _db.Patients.FindAsync(id);
        if (patient == null)
        {
            return ApiResponse<PatientDto>.Fail("Patient not found.");
        }
        return ApiResponse<PatientDto>.Ok(MapToDto(patient));
    }

    public async Task<ApiResponse<PatientDto>> GetPatientByUhidAsync(string uhid)
    {
        var cleanUhid = uhid.Trim().ToLower();
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Uhid.ToLower() == cleanUhid);
        if (patient == null)
        {
            return ApiResponse<PatientDto>.Fail("Patient not found.");
        }
        return ApiResponse<PatientDto>.Ok(MapToDto(patient));
    }

    public async Task<ApiResponse<PatientDto>> CreatePatientAsync(CreatePatientDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.Name))
        {
            return ApiResponse<PatientDto>.Fail("Patient name is required.");
        }

        string uhid;
        if (!string.IsNullOrWhiteSpace(dto.Uhid))
        {
            uhid = dto.Uhid.Trim();
        }
        else
        {
            var count = await _db.Patients.CountAsync();
            uhid = $"UHID-{DateTime.UtcNow.Year}-{(count + 1):D3}";
        }

        var patient = new Patient
        {
            Uhid = uhid,
            Name = dto.Name.Trim(),
            Age = dto.Age,
            Gender = dto.Gender,
            Mobile = dto.Mobile,
            Email = dto.Email,
            Address = dto.Address,
            PatientSource = dto.PatientSource ?? "Outpatient (OP)",
            Mobility = dto.Mobility ?? "Ambulatory",
            ReferringDoctor = dto.ReferringDoctor,
            PurposeOfScan = dto.PurposeOfScan,
            SuspectedPathology = dto.SuspectedPathology,
            ClinicalNotes = dto.ClinicalNotes,
            CreatedAt = DateTime.UtcNow
        };

        _db.Patients.Add(patient);
        await _db.SaveChangesAsync();

        return ApiResponse<PatientDto>.Ok(MapToDto(patient), "Patient created successfully.");
    }

    public async Task<ApiResponse<PatientDto>> UpdatePatientAsync(int id, CreatePatientDto dto)
    {
        var patient = await _db.Patients.FindAsync(id);
        if (patient == null)
        {
            return ApiResponse<PatientDto>.Fail("Patient not found.");
        }

        if (!string.IsNullOrWhiteSpace(dto.Name)) patient.Name = dto.Name.Trim();
        if (dto.Age.HasValue) patient.Age = dto.Age.Value;
        if (!string.IsNullOrWhiteSpace(dto.Gender)) patient.Gender = dto.Gender;
        if (dto.Mobile != null) patient.Mobile = dto.Mobile;
        if (dto.Email != null) patient.Email = dto.Email;
        if (dto.Address != null) patient.Address = dto.Address;
        if (!string.IsNullOrWhiteSpace(dto.PatientSource)) patient.PatientSource = dto.PatientSource;
        if (!string.IsNullOrWhiteSpace(dto.Mobility)) patient.Mobility = dto.Mobility;
        if (dto.ReferringDoctor != null) patient.ReferringDoctor = dto.ReferringDoctor;
        if (dto.PurposeOfScan != null) patient.PurposeOfScan = dto.PurposeOfScan;
        if (dto.SuspectedPathology != null) patient.SuspectedPathology = dto.SuspectedPathology;
        if (dto.ClinicalNotes != null) patient.ClinicalNotes = dto.ClinicalNotes;

        await _db.SaveChangesAsync();
        return ApiResponse<PatientDto>.Ok(MapToDto(patient), "Patient updated successfully.");
    }

    private static PatientDto MapToDto(Patient p)
    {
        return new PatientDto
        {
            Id = p.Id,
            Uhid = p.Uhid,
            Name = p.Name,
            Age = p.Age,
            Gender = p.Gender,
            Mobile = p.Mobile,
            Email = p.Email,
            Address = p.Address,
            PatientSource = p.PatientSource,
            Mobility = p.Mobility,
            ReferringDoctor = p.ReferringDoctor,
            PurposeOfScan = p.PurposeOfScan,
            SuspectedPathology = p.SuspectedPathology,
            ClinicalNotes = p.ClinicalNotes
        };
    }
}
