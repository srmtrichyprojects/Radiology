using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class ScheduledTokenActivationService : BackgroundService
{
    private readonly IServiceProvider _services;
    private readonly ILogger<ScheduledTokenActivationService> _logger;

    public ScheduledTokenActivationService(
        IServiceProvider services,
        ILogger<ScheduledTokenActivationService> logger)
    {
        _services = services;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Scheduled Token Activation Service started.");
        
        // Run immediately on startup to activate any tokens that should have been activated while app was offline
        await ActivateScheduledTokens();
        
        // Then run every hour
        using var timer = new PeriodicTimer(TimeSpan.FromHours(1));
        
        while (!stoppingToken.IsCancellationRequested && await timer.WaitForNextTickAsync(stoppingToken))
        {
            await ActivateScheduledTokens();
        }
    }

    private async Task ActivateScheduledTokens()
    {
        try
        {
            using var scope = _services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();
            
            var todayStr = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var today = DateTime.UtcNow.Date;
            
            // Load all scheduled tokens and filter in memory (EF Core cannot translate DateTime comparisons in LINQ)
            var allScheduledTokens = await db.Tokens
                .Where(t => t.Status == TokenStatus.Scheduled && t.ScheduledDate != null)
                .ToListAsync();
            
            var tokensToActivate = allScheduledTokens
                .Where(t => t.ScheduledDate!.Value.Date <= today)
                .ToList();
            
            if (tokensToActivate.Any())
            {
                int totalAffectedRows = 0;
                
                foreach (var token in tokensToActivate)
                {
                    // Database-level atomic conditional update using string status values
                    // Status column uses HasConversion to store enum as lowercase string
                    var affectedRows = await db.Database.ExecuteSqlRawAsync(
                        @"UPDATE tokens 
                          SET ""Status"" = {0}, ""UpdatedAt"" = {1} 
                          WHERE ""Id"" = {2} AND ""Status"" = {3}",
                        "waiting",           // Status enum stored as lowercase string
                        DateTime.UtcNow,
                        token.Id,
                        "scheduled"          // Status enum stored as lowercase string
                    );
                    
                    if (affectedRows > 0)
                    {
                        totalAffectedRows += affectedRows;
                        
                        _logger.LogInformation(
                            "Activated scheduled token {TokenNumber} (ID: {TokenId}) for appointment date {AppointmentDate}",
                            token.TokenNumber,
                            token.Id,
                            token.ScheduledDate?.ToString("yyyy-MM-dd"));
                    }
                    else
                    {
                        _logger.LogDebug(
                            "Token {TokenNumber} (ID: {TokenId}) already processed (status changed externally)",
                            token.TokenNumber,
                            token.Id);
                    }
                }
                
                if (totalAffectedRows > 0)
                {
                    _logger.LogInformation(
                        "Successfully activated {Count} scheduled token(s) for date {Date}", 
                        totalAffectedRows, 
                        todayStr);
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Error occurred while activating scheduled tokens");
        }
    }
}
