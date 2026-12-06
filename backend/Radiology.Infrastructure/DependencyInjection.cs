using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Infrastructure.Data;
using Radiology.Infrastructure.Services;

namespace Radiology.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection");
        
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "Database connection string 'DefaultConnection' is missing or empty. " +
                "Set environment variable ConnectionStrings__DefaultConnection or configure in appsettings.json.");
        }

        services.AddDbContext<RadiologyDbContext>(options =>
            options.UseNpgsql(connectionString, npgsqlOptions =>
            {
                // Set command timeout to 30 seconds (prevents indefinite hangs)
                npgsqlOptions.CommandTimeout(30);
                
                // Enable automatic retry on transient failures
                npgsqlOptions.EnableRetryOnFailure(
                    maxRetryCount: 3,
                    maxRetryDelay: TimeSpan.FromSeconds(5),
                    errorCodesToAdd: null
                );
                
                // Set migration history table
                npgsqlOptions.MigrationsHistoryTable("__EFMigrationsHistory");
            }));

        // Configure EmailSettings from appsettings.json - manual approach for .NET 10 compatibility
        var emailSection = configuration.GetSection("EmailSettings");
        var emailSettings = new EmailSettings
        {
            SmtpHost = emailSection[nameof(EmailSettings.SmtpHost)] ?? "",
            SmtpPort = int.TryParse(emailSection[nameof(EmailSettings.SmtpPort)], out var port) ? port : 587,
            EnableSsl = bool.TryParse(emailSection[nameof(EmailSettings.EnableSsl)], out var ssl) && ssl,
            SenderEmail = emailSection[nameof(EmailSettings.SenderEmail)] ?? "",
            SenderName = emailSection[nameof(EmailSettings.SenderName)] ?? "",
            Username = emailSection[nameof(EmailSettings.Username)] ?? "",
            Password = emailSection[nameof(EmailSettings.Password)] ?? ""
        };
        services.AddSingleton(Microsoft.Extensions.Options.Options.Create(emailSettings));
        
        services.AddScoped<IJwtService, JwtService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IPatientService, PatientService>();
        services.AddScoped<ITokenService, TokenService>();
        services.AddScoped<IQueueService, QueueService>();
        services.AddScoped<IResourceService, ResourceService>();
        services.AddScoped<IConsultationService, ConsultationService>();
        services.AddScoped<IStatisticsService, StatisticsService>();
        services.AddScoped<IWorkLogService, WorkLogService>();
        services.AddScoped<IPatientPortalService, PatientPortalService>();
        services.AddScoped<IEmailService, EmailService>();

        return services;
    }
}
