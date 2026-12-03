namespace Radiology.Domain.Entities;

/// <summary>
/// Represents a password reset token for secure password recovery.
/// Stores only the SHA256 hash of the actual token, never the plaintext token.
/// </summary>
public class PasswordResetToken
{
    public int Id { get; set; }
    
    /// <summary>
    /// The user requesting the password reset
    /// </summary>
    public int UserId { get; set; }
    
    /// <summary>
    /// SHA256 hash of the actual reset token (never store plaintext token)
    /// </summary>
    public string TokenHash { get; set; } = string.Empty;
    
    /// <summary>
    /// Token expiration time (typically 15-30 minutes from creation)
    /// </summary>
    public DateTime ExpiresAt { get; set; }
    
    /// <summary>
    /// Whether this token has been used for a password reset
    /// </summary>
    public bool IsUsed { get; set; } = false;
    
    /// <summary>
    /// When the token was created
    /// </summary>
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    
    /// <summary>
    /// When the token was used (if applicable)
    /// </summary>
    public DateTime? UsedAt { get; set; }
    
    // Navigation property
    public User User { get; set; } = null!;
}
