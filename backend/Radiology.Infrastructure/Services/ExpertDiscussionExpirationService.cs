using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Radiology.Infrastructure.Data;

namespace Radiology.Infrastructure.Services;

public class ExpertDiscussionExpirationService : BackgroundService
{
    private readonly IServiceProvider _serviceProvider;
    private readonly ILogger<ExpertDiscussionExpirationService> _logger;

    public ExpertDiscussionExpirationService(
        IServiceProvider serviceProvider,
        ILogger<ExpertDiscussionExpirationService> logger)
    {
        _serviceProvider = serviceProvider;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("Expert Discussion Expiration Service started.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await AutoCompleteExpiredDiscussionsAsync();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error in Expert Discussion Expiration Service");
            }

            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }

        _logger.LogInformation("Expert Discussion Expiration Service stopped.");
    }

    private async Task AutoCompleteExpiredDiscussionsAsync()
    {
        using var scope = _serviceProvider.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<RadiologyDbContext>();

        await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted);

        try
        {
            var now = DateTime.UtcNow;

            // Use PostgreSQL UPDATE ... RETURNING to capture exact completed IDs
            var completedIds = await db.Database
                .SqlQueryRaw<string>(@"
                    UPDATE consultation_requests
                    SET ""Status"" = 'completed',
                        ""EndedAt"" = @p0,
                        ""UpdatedAt"" = @p0
                    WHERE ""Status"" = 'in_consultation'
                      AND ""StartedAt"" IS NOT NULL
                      AND ""RequestedDurationMinutes"" IS NOT NULL
                      AND ""EndedAt"" IS NULL
                      AND (""StartedAt"" + (""RequestedDurationMinutes"" || ' minutes')::INTERVAL) <= @p0
                    RETURNING ""Id""",
                    now)
                .ToListAsync();

            if (!completedIds.Any())
            {
                await transaction.RollbackAsync();
                return;
            }

            // Delete assignments ONLY for exact IDs returned by UPDATE
            var deletedAssignments = await db.ActiveDiscussionAssignments
                .Where(a => completedIds.Contains(a.ConsultationRequestId))
                .ExecuteDeleteAsync();

            await transaction.CommitAsync();

            _logger.LogInformation(
                "Auto-completed {DiscussionCount} expired discussions, released {AssignmentCount} assignments",
                completedIds.Count, deletedAssignments);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync();
            _logger.LogError(ex, "Error auto-completing expired discussions, transaction rolled back");
        }
    }
}
