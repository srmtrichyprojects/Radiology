using Radiology.Application.Common;
using Radiology.Application.DTOs;
using Radiology.Domain.Entities;
using System.Security.Claims;

namespace Radiology.Application.Interfaces;

public interface IAuthService
{
    Task<ApiResponse<LoginResponseDto>> LoginAsync(LoginRequestDto request);
    Task<ApiResponse<LoginResponseDto>> RefreshTokenAsync(RefreshTokenRequestDto request);
    Task<ApiResponse<bool>> LogoutAsync(int userId);
    Task<ApiResponse<UserDto>> GetCurrentUserAsync(int userId);
    Task<ApiResponse<bool>> ForgotPasswordAsync(ForgotPasswordDto request);
    Task<ApiResponse<bool>> ResetPasswordAsync(ResetPasswordDto request);
    Task<ApiResponse<bool>> ChangePasswordAsync(int userId, ChangePasswordDto request);
}

public interface IUserService
{
    Task<ApiResponse<List<UserDto>>> GetUsersAsync(int? requestingUserId, string? roleFilter = null);
    Task<ApiResponse<UserDto>> GetUserByIdAsync(int id);
    Task<ApiResponse<UserDto>> CreateUserAsync(CreateUserDto dto, int? requestingUserId);
    Task<ApiResponse<UserDto>> UpdateUserAsync(int id, UpdateUserDto dto, int? requestingUserId);
    Task<ApiResponse<UserDto>> ToggleUserStatusAsync(int id, bool? active, int? requestingUserId);
    Task<ApiResponse<bool>> DeleteUserAsync(int id, int? requestingUserId);
}

public interface IPatientService
{
    Task<ApiResponse<List<PatientDto>>> GetPatientsAsync(string? search = null);
    Task<ApiResponse<PatientDto>> GetPatientByIdAsync(int id);
    Task<ApiResponse<PatientDto>> GetPatientByUhidAsync(string uhid);
    Task<ApiResponse<PatientDto>> CreatePatientAsync(CreatePatientDto dto);
    Task<ApiResponse<PatientDto>> UpdatePatientAsync(int id, CreatePatientDto dto);
}

public interface ITokenService
{
    Task<ApiResponse<List<TokenDto>>> GetAllTokensAsync(string? date = null, string? roomId = null, string? status = null);
    Task<ApiResponse<TokenDto>> GetTokenByIdAsync(string id);
    Task<ApiResponse<TokenDto>> GetTokenByNumberAsync(string tokenNumber);
    Task<ApiResponse<TokenDto>> GenerateTokenAsync(GenerateTokenRequestDto request);
    Task<ApiResponse<List<TokenDto>>> GetScheduledTokensAsync(string? date = null);
    Task<ApiResponse<TokenDto>> CheckInScheduledTokenAsync(string tokenId);
}

public interface IQueueService
{
    Task<ApiResponse<List<TokenDto>>> CallPatientAsync(CallPatientDto dto);
    Task<ApiResponse<List<TokenDto>>> StartScanAsync(string tokenId);
    Task<ApiResponse<List<TokenDto>>> CompleteScanAsync(string tokenId, int? userId = null);
    Task<ApiResponse<List<TokenDto>>> MarkNoShowAsync(string tokenId);
    Task<ApiResponse<List<TokenDto>>> SetPriorityAsync(UpdatePriorityDto dto, string? changedBy);
    Task<ApiResponse<List<TokenDto>>> TransferQueueAsync(TransferQueueDto dto, string? changedBy);
    Task<ApiResponse<List<TokenDto>>> SwapRoomAsync(SwapRoomDto dto);
    Task<ApiResponse<List<TokenDto>>> EmergencySwapAsync(EmergencySwapDto dto);
    Task<ApiResponse<string>> ResetStaleTokenAsync(string tokenId);
}

public interface IResourceService
{
    Task<ApiResponse<List<RoomDto>>> GetRoomsAsync();
    Task<ApiResponse<RoomDto>> GetRoomByIdAsync(string id);
    Task<ApiResponse<List<MachineDto>>> GetMachinesAsync();
    Task<ApiResponse<MachineDto>> GetMachineByIdAsync(string id);
    Task<ApiResponse<List<ModalityDto>>> GetModalitiesAsync();
    Task<ApiResponse<List<ProtocolDto>>> GetProtocolsAsync(string? modalityId = null);
    Task<ApiResponse<ProtocolDto>> CreateProtocolAsync(ProtocolDto dto);
    Task<ApiResponse<ProtocolDto>> UpdateProtocolDurationAsync(string id, int durationMinutes);
    Task<ApiResponse<bool>> ReassignRoomDoctorAsync(ReassignDoctorDto dto);
    Task<ApiResponse<bool>> StartBioBreakAsync(BioBreakDto dto, int? userId = null);
    Task<ApiResponse<bool>> EndBioBreakAsync(string roomId, int? userId = null);
    Task<ApiResponse<Dictionary<string, int>>> GetTokenBreakAdjustmentsAsync(string roomId);
    Task<ApiResponse<bool>> SetMachineLockAsync(string machineId, SetMachineLockDto dto);
    Task<ApiResponse<List<MachineLockRequestDto>>> GetMachineLockRequestsAsync();
    Task<ApiResponse<MachineLockRequestDto>> CreateMachineLockRequestAsync(CreateMachineLockRequestDto dto);
    Task<ApiResponse<bool>> ApproveMachineLockRequestAsync(string requestId, string adminName);
    Task<ApiResponse<bool>> RejectMachineLockRequestAsync(string requestId, string adminName, string? remarks);
    
    // Machine Staff Assignment methods
    Task<ApiResponse<bool>> AssignStaffToMachineAsync(string machineId, AssignStaffToMachineDto dto);
    Task<ApiResponse<MachineStaffDto>> GetMachineStaffAssignmentsAsync(string machineId);
    Task<ApiResponse<bool>> RemoveStaffAssignmentAsync(string machineId, string role);
}

public interface IConsultationService
{
    // Legacy methods (keep for backward compatibility)
    Task<ApiResponse<List<ConsultationRequestDto>>> GetRequestsForDoctorAsync(string doctorId);
    Task<ApiResponse<ConsultationRequestDto>> SendRequestAsync(ConsultationRequestDto dto);
    Task<ApiResponse<bool>> UpdateStatusAsync(string requestId, string status);
    Task<ApiResponse<bool>> ReassignDoctorAsync(string requestId, string newDoctorId, string newDoctorName);
    
    // Phase 2 methods
    Task<ApiResponse<DutyCoverStaffResponseDto>> GetDutyCoverStaffAsync(string category, int excludeUserId);
    Task<ApiResponse<string>> SendExpertDiscussionRequestAsync(SendDiscussionRequestDto dto);
    Task<ApiResponse<DiscussionTimingDto>> StartDiscussionAsync(string requestId, ClaimsPrincipal currentUser);
    Task<ApiResponse<DiscussionTimingDto>> EndDiscussionAsync(string requestId, ClaimsPrincipal currentUser);
    Task<ApiResponse<ActiveDiscussionResponseDto>> GetActiveDiscussionAsync(ClaimsPrincipal currentUser);
}

public interface IStatisticsService
{
    Task<ApiResponse<AdminMetricsDto>> GetAdminMetricsAsync();
    Task<ApiResponse<DateBoundsDto>> GetDateBoundsAsync();
    Task<ApiResponse<RegistrationMetricsDto>> GetRegistrationMetricsAsync(string? fromDate, string? toDate);
    Task<ApiResponse<List<DailyRowDto>>> GetDailyRegistrationDataAsync(string? fromDate, string? toDate);
    Task<ApiResponse<ModalityDistributionResultDto>> GetModalityDistributionAsync(string? fromDate, string? toDate);
}

public interface IWorkLogService
{
    Task<ApiResponse<List<WorkLogDto>>> GetStaffDutyLogsAsync(string? doctorId = null);
    Task<ApiResponse<List<AuditRowDto>>> GetAuditLogsAsync(string? doctorId = null, string? category = null, string? search = null);
}

public interface IPatientPortalService
{
    Task<ApiResponse<PatientPortalTrackingDto>> TrackPatientAsync(string tokenNumber);
}

public interface IJwtService
{
    string GenerateAccessToken(User user);
    string GenerateRefreshToken();
    int? ValidateTokenAndGetUserId(string token);
}
