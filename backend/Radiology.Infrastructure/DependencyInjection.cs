using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Radiology.Application.Interfaces;
using Radiology.Infrastructure.Data;
using Radiology.Infrastructure.Services;

namespace Radiology.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString("DefaultConnection")
    ?? throw new InvalidOperationException(
        "Database connection string 'DefaultConnection' is missing.");

        services.AddDbContext<RadiologyDbContext>(options =>
            options.UseNpgsql(connectionString));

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

        return services;
    }
}
