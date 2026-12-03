using System.Text.Json.Serialization;

namespace Radiology.Application.DTOs;

public class LoginRequestDto
{
    public string Email { get; set; } = string.Empty;
    public string Password { get; set; } = string.Empty;
}

public class LoginResponseDto
{
    [JsonPropertyName("token")]
    public string Token { get; set; } = string.Empty;

    [JsonPropertyName("refreshToken")]
    public string? RefreshToken { get; set; }

    [JsonPropertyName("expiresAt")]
    public DateTime ExpiresAt { get; set; }

    [JsonPropertyName("user")]
    public UserDto User { get; set; } = null!;
}

public class RefreshTokenRequestDto
{
    public string Token { get; set; } = string.Empty;
    public string RefreshToken { get; set; } = string.Empty;
}

public class ForgotPasswordDto
{
    public string Email { get; set; } = string.Empty;
}

public class ResetPasswordDto
{
    /// <summary>
    /// The password reset token from the email link
    /// </summary>
    public string Token { get; set; } = string.Empty;
    
    /// <summary>
    /// The new password to set
    /// </summary>
    public string NewPassword { get; set; } = string.Empty;
    
    /// <summary>
    /// Confirmation of the new password (must match NewPassword)
    /// </summary>
    public string ConfirmPassword { get; set; } = string.Empty;
}

public class ChangePasswordDto
{
    /// <summary>
    /// The user's current password for verification
    /// </summary>
    public string CurrentPassword { get; set; } = string.Empty;
    
    /// <summary>
    /// The new password to set
    /// </summary>
    public string NewPassword { get; set; } = string.Empty;
    
    /// <summary>
    /// Confirmation of the new password (must match NewPassword)
    /// </summary>
    public string ConfirmPassword { get; set; } = string.Empty;
}
