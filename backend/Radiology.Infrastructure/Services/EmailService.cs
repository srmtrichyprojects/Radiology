using System.Net;
using System.Net.Mail;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;

namespace Radiology.Infrastructure.Services;

public class EmailService : IEmailService
{
    private readonly EmailSettings _emailSettings;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IOptions<EmailSettings> emailSettings, ILogger<EmailService> logger)
    {
        _emailSettings = emailSettings.Value;
        _logger = logger;
    }

    public async Task<bool> SendEmailAsync(EmailMessage message)
    {
        try
        {
            // Validate SMTP configuration
            if (string.IsNullOrWhiteSpace(_emailSettings.SmtpHost) ||
                string.IsNullOrWhiteSpace(_emailSettings.Username) ||
                string.IsNullOrWhiteSpace(_emailSettings.Password))
            {
                _logger.LogWarning("Email service not configured. SMTP settings are missing.");
                return false;
            }

            using var smtpClient = new SmtpClient(_emailSettings.SmtpHost, _emailSettings.SmtpPort)
            {
                EnableSsl = _emailSettings.EnableSsl,
                Credentials = new NetworkCredential(_emailSettings.Username, _emailSettings.Password),
                Timeout = 30000 // 30 seconds
            };

            using var mailMessage = new MailMessage
            {
                From = new MailAddress(_emailSettings.SenderEmail, _emailSettings.SenderName),
                Subject = message.Subject,
                Body = message.HtmlBody,
                IsBodyHtml = true
            };

            mailMessage.To.Add(new MailAddress(message.ToEmail, message.ToName));

            // Add plain text alternative if provided
            if (!string.IsNullOrWhiteSpace(message.PlainTextBody))
            {
                var plainView = AlternateView.CreateAlternateViewFromString(message.PlainTextBody, null, "text/plain");
                mailMessage.AlternateViews.Add(plainView);
            }

            await smtpClient.SendMailAsync(mailMessage);
            _logger.LogInformation("Email sent successfully to {Email}", message.ToEmail);
            return true;
        }
        catch (SmtpException ex)
        {
            _logger.LogError(ex, "SMTP error sending email to {Email}: {Message}", message.ToEmail, ex.Message);
            return false;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unexpected error sending email to {Email}", message.ToEmail);
            return false;
        }
    }

    public async Task<bool> SendPasswordResetEmailAsync(string toEmail, string toName, string resetToken, string frontendUrl)
    {
        var resetLink = $"{frontendUrl}/reset-password?token={Uri.EscapeDataString(resetToken)}";

        var htmlBody = $@"
<!DOCTYPE html>
<html>
<head>
    <meta charset=""utf-8"">
    <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"">
    <title>Password Reset - SRM Radiology System</title>
</head>
<body style=""font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;"">
    <div style=""background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;"">
        <h1 style=""color: white; margin: 0; font-size: 24px;"">🏥 SRM Medical College</h1>
        <p style=""color: #e0e7ff; margin: 5px 0 0 0;"">Radiology Queue Management System</p>
    </div>
    
    <div style=""background: #f8fafc; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 10px 10px;"">
        <h2 style=""color: #1e293b; margin-top: 0;"">Password Reset Request</h2>
        
        <p>Hello <strong>{toName}</strong>,</p>
        
        <p>We received a request to reset your password for the SRM Radiology Queue Management System.</p>
        
        <p>To reset your password, click the button below:</p>
        
        <div style=""text-align: center; margin: 30px 0;"">
            <a href=""{resetLink}"" 
               style=""display: inline-block; padding: 14px 32px; background: #3b82f6; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;"">
                Reset Password
            </a>
        </div>
        
        <p style=""color: #64748b; font-size: 14px;"">Or copy and paste this link into your browser:</p>
        <p style=""background: white; padding: 12px; border: 1px solid #e2e8f0; border-radius: 4px; word-break: break-all; font-size: 13px; color: #3b82f6;"">{resetLink}</p>
        
        <div style=""background: #fef3c7; border-left: 4px solid #f59e0b; padding: 15px; margin: 20px 0; border-radius: 4px;"">
            <p style=""margin: 0; color: #92400e; font-size: 14px;"">
                ⚠️ <strong>Security Notice:</strong> This link will expire in 30 minutes and can only be used once.
            </p>
        </div>
        
        <p style=""color: #64748b; font-size: 14px; margin-top: 20px;"">
            If you didn't request a password reset, please ignore this email or contact your system administrator if you have concerns.
        </p>
        
        <hr style=""border: none; border-top: 1px solid #e2e8f0; margin: 30px 0;"">
        
        <p style=""color: #94a3b8; font-size: 12px; text-align: center; margin: 0;"">
            © 2026 Trichy SRM Medical College Hospital &amp; Research Centre<br>
            Department of Radiology &amp; Imaging Sciences
        </p>
    </div>
</body>
</html>";

        var plainTextBody = $@"
SRM Medical College - Radiology Queue Management System
Password Reset Request

Hello {toName},

We received a request to reset your password for the SRM Radiology Queue Management System.

To reset your password, please visit the following link:
{resetLink}

SECURITY NOTICE: This link will expire in 30 minutes and can only be used once.

If you didn't request a password reset, please ignore this email or contact your system administrator.

© 2026 Trichy SRM Medical College Hospital & Research Centre
Department of Radiology & Imaging Sciences
";

        var message = new EmailMessage
        {
            ToEmail = toEmail,
            ToName = toName,
            Subject = "Password Reset Request - SRM Radiology System",
            HtmlBody = htmlBody,
            PlainTextBody = plainTextBody
        };

        return await SendEmailAsync(message);
    }
}
