using Radiology.Application.DTOs;

namespace Radiology.Application.Interfaces;

public interface IEmailService
{
    Task<bool> SendEmailAsync(EmailMessage message);
    Task<bool> SendPasswordResetEmailAsync(string toEmail, string toName, string resetToken, string frontendUrl);
}
