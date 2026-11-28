using Microsoft.EntityFrameworkCore;
using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class UserService : IUserService
{
    private readonly RadiologyDbContext _db;

    public UserService(RadiologyDbContext db)
    {
        _db = db;
    }

    public async Task<ApiResponse<List<UserDto>>> GetUsersAsync(int? requestingUserId, string? roleFilter = null)
    {
        var query = _db.Users.AsNoTracking();

        if (requestingUserId.HasValue)
        {
            var reqUser = await _db.Users.FindAsync(requestingUserId.Value);
            if (reqUser?.Role == UserRole.HOD)
            {
                // HOD cannot view Administrator accounts
                query = query.Where(u => u.Role != UserRole.Admin);
            }
        }

        if (!string.IsNullOrWhiteSpace(roleFilter) && Enum.TryParse<UserRole>(roleFilter, true, out var r))
        {
            query = query.Where(u => u.Role == r);
        }

        var users = await query.OrderBy(u => u.Id).ToListAsync();
        var dtos = users.Select(u => MapToDto(u)).ToList();
        return ApiResponse<List<UserDto>>.Ok(dtos);
    }

    public async Task<ApiResponse<UserDto>> GetUserByIdAsync(int id)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);

        if (user == null)
        {
            return ApiResponse<UserDto>.Fail("User not found.");
        }

        return ApiResponse<UserDto>.Ok(MapToDto(user));
    }

    public async Task<ApiResponse<UserDto>> CreateUserAsync(CreateUserDto dto, int? requestingUserId)
    {
        if (string.IsNullOrWhiteSpace(dto.Name) || string.IsNullOrWhiteSpace(dto.Email))
        {
            return ApiResponse<UserDto>.Fail("Name and email are required.");
        }

        var emailLower = dto.Email.Trim().ToLower();
        if (await _db.Users.AnyAsync(u => u.Email.ToLower() == emailLower))
        {
            return ApiResponse<UserDto>.Fail("A user with this email address already exists.");
        }

        if (!Enum.TryParse<UserRole>(dto.Role, true, out var role))
        {
            role = UserRole.Radiologist;
        }

        // Determine employee ID
        var maxId = await _db.Users.MaxAsync(u => (int?)u.Id) ?? 0;
        var nextId = maxId + 1;
        var empId = !string.IsNullOrWhiteSpace(dto.EmployeeId)
            ? dto.EmployeeId
            : $"EMP-{nextId:D3}";

        var password = !string.IsNullOrWhiteSpace(dto.Password) ? dto.Password : "12345";
        var passwordHash = BCrypt.Net.BCrypt.HashPassword(password);

        var newUser = new User
        {
            EmployeeId = empId,
            DoctorId = dto.DoctorId,
            Name = dto.Name.Trim(),
            Email = emailLower,
            PasswordHash = passwordHash,
            Role = role,
            Department = dto.Department ?? "Radiology",
            Phone = dto.Phone,
            IsActive = true,
            AverageScansPerDay = dto.AverageScansPerDay ?? (role == UserRole.Radiologist || role == UserRole.HOD ? 20 : null),
            AssignedRoom = dto.AssignedRoom,
            CreatedAt = DateTime.UtcNow
        };

        _db.Users.Add(newUser);
        await _db.SaveChangesAsync();

        return ApiResponse<UserDto>.Ok(MapToDto(newUser), "User created successfully.");
    }

    public async Task<ApiResponse<UserDto>> UpdateUserAsync(int id, UpdateUserDto dto, int? requestingUserId)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null)
        {
            return ApiResponse<UserDto>.Fail($"User with ID {id} not found.");
        }

        if (requestingUserId.HasValue)
        {
            var reqUser = await _db.Users.FindAsync(requestingUserId.Value);
            if (reqUser?.Role == UserRole.HOD && user.Role == UserRole.Admin)
            {
                return ApiResponse<UserDto>.Fail("Unauthorized: HOD cannot edit Administrator accounts.");
            }
        }

        if (!string.IsNullOrWhiteSpace(dto.Name)) user.Name = dto.Name.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Email)) user.Email = dto.Email.Trim().ToLower();
        if (!string.IsNullOrWhiteSpace(dto.Department)) user.Department = dto.Department;
        if (dto.Phone != null) user.Phone = dto.Phone;
        else if (dto.PhoneNumber != null) user.Phone = dto.PhoneNumber;

        if (dto.IsActive.HasValue) user.IsActive = dto.IsActive.Value;
        else if (dto.Active.HasValue) user.IsActive = dto.Active.Value;
        else if (!string.IsNullOrWhiteSpace(dto.Status)) user.IsActive = dto.Status.ToLower() == "active";

        if (dto.AverageScansPerDay.HasValue) user.AverageScansPerDay = dto.AverageScansPerDay.Value;
        else if (dto.ScanCount.HasValue) user.AverageScansPerDay = dto.ScanCount.Value;

        if (!string.IsNullOrWhiteSpace(dto.AssignedRoom)) user.AssignedRoom = dto.AssignedRoom;
        if (!string.IsNullOrWhiteSpace(dto.Password)) user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);

        if (!string.IsNullOrWhiteSpace(dto.Role) && Enum.TryParse<UserRole>(dto.Role, true, out var role))
        {
            user.Role = role;
        }

        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return ApiResponse<UserDto>.Ok(MapToDto(user), "User updated successfully.");
    }

    public async Task<ApiResponse<UserDto>> ToggleUserStatusAsync(int id, bool? active, int? requestingUserId)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null)
        {
            return ApiResponse<UserDto>.Fail($"User with ID {id} not found.");
        }

        user.IsActive = active ?? !user.IsActive;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return ApiResponse<UserDto>.Ok(MapToDto(user), $"User status changed to {(user.IsActive ? "active" : "inactive")}.");
    }

    public async Task<ApiResponse<bool>> DeleteUserAsync(int id, int? requestingUserId)
    {
        var user = await _db.Users.FindAsync(id);
        if (user == null)
        {
            return ApiResponse<bool>.Fail($"User with ID {id} not found.");
        }

        if (requestingUserId.HasValue)
        {
            if (requestingUserId.Value == id)
            {
                return ApiResponse<bool>.Fail("You cannot delete your own account.");
            }
            var reqUser = await _db.Users.FindAsync(requestingUserId.Value);
            if (reqUser?.Role == UserRole.HOD && user.Role == UserRole.Admin)
            {
                return ApiResponse<bool>.Fail("Unauthorized: HOD cannot delete Administrator accounts.");
            }
        }

        // Soft-delete / deactivate
        user.IsActive = false;
        user.UpdatedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync();

        return ApiResponse<bool>.Ok(true, "User deactivated successfully.");
    }

    private static UserDto MapToDto(User u)
    {
        return new UserDto
        {
            Id = u.Id,
            EmployeeId = u.EmployeeId,
            DoctorId = u.DoctorId,
            DoctorName = u.Name,
            Name = u.Name,
            Email = u.Email,
            Role = u.Role.ToString(),
            Department = u.Department,
            Phone = u.Phone,
            Status = u.IsActive ? "active" : "inactive",
            IsActive = u.IsActive,
            AverageScansPerDay = u.AverageScansPerDay,
            AssignedRoom = u.AssignedRoom
        };
    }
}
