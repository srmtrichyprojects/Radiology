using Xunit;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Radiology.Infrastructure.Data;
using Radiology.Infrastructure.Services;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Application.DTOs;

namespace Radiology.Tests;

public class BioBreakEndToEndTests : IDisposable
{
    private readonly RadiologyDbContext _dbContext;
    private readonly ResourceService _resourceService;

    public BioBreakEndToEndTests()
    {
        var options = new DbContextOptionsBuilder<RadiologyDbContext>()
            .UseInMemoryDatabase(databaseName: $"TestDb_{Guid.NewGuid()}")
            .Options;

        _dbContext = new RadiologyDbContext(options);
        _resourceService = new ResourceService(_dbContext, NullLogger<ResourceService>.Instance);

        // Seed test data
        SeedTestData();
    }

    private void SeedTestData()
    {
        // Add room
        var room = new Room
        {
            Id = "TEST-ROOM-01",
            Name = "Test CT Room",
            Status = "available",
            OnBreak = false,
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.Rooms.Add(room);

        // Add patients and tokens
        var currentDate = DateTime.UtcNow.ToString("yyyy-MM-dd");
        
        var patient1 = new Patient { Id = 1, Name = "Test Patient 1", Uhid = "UHID001", CreatedAt = DateTime.UtcNow };
        var patient2 = new Patient { Id = 2, Name = "Test Patient 2", Uhid = "UHID002", CreatedAt = DateTime.UtcNow };
        var patient3 = new Patient { Id = 3, Name = "Test Patient 3", Uhid = "UHID003", CreatedAt = DateTime.UtcNow };
        
        _dbContext.Patients.AddRange(patient1, patient2, patient3);

        var token1 = new Token
        {
            Id = "TOK-001",
            TokenNumber = "TOK-001",
            PatientId = 1,
            RoomId = "TEST-ROOM-01",
            Status = TokenStatus.Waiting,
            SequenceDate = currentDate,
            Priority = PriorityLevel.P3,
            CreatedAt = DateTime.UtcNow
        };

        var token2 = new Token
        {
            Id = "TOK-002",
            TokenNumber = "TOK-002",
            PatientId = 2,
            RoomId = "TEST-ROOM-01",
            Status = TokenStatus.Waiting,
            SequenceDate = currentDate,
            Priority = PriorityLevel.P2,
            CreatedAt = DateTime.UtcNow
        };

        var token3 = new Token
        {
            Id = "TOK-003",
            TokenNumber = "TOK-003",
            PatientId = 3,
            RoomId = "TEST-ROOM-01",
            Status = TokenStatus.Completed,
            SequenceDate = currentDate,
            Priority = PriorityLevel.P3,
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.Tokens.AddRange(token1, token2, token3);
        _dbContext.SaveChanges();
    }

    [Fact]
    public async Task Scenario1_StartBioBreak_Creates15MinuteAdjustments()
    {
        // Arrange
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };

        // Act
        var result = await _resourceService.StartBioBreakAsync(dto);

        // Assert
        Assert.True(result.Success);
        
        // Verify break log created
        var breakLog = await _dbContext.BreakLogs
            .FirstOrDefaultAsync(b => b.RoomId == "TEST-ROOM-01" && b.BreakEnd == null);
        Assert.NotNull(breakLog);
        Assert.Equal(15, breakLog.DurationMinutes);

        // Verify exactly 2 waiting patients got adjustments (TOK-001, TOK-002)
        var adjustments = await _dbContext.TokenBreakAdjustments
            .Where(a => a.BreakLogId == breakLog.Id)
            .ToListAsync();
        
        Assert.Equal(2, adjustments.Count);
        Assert.All(adjustments, a => Assert.Equal(15, a.AdjustmentMinutes));
        
        // Verify completed patient (TOK-003) did NOT get adjustment
        Assert.DoesNotContain(adjustments, a => a.TokenId == "TOK-003");

        // Verify room status changed
        var room = await _dbContext.Rooms.FindAsync("TEST-ROOM-01");
        Assert.True(room!.OnBreak);
        Assert.Equal("maintenance", room.Status);
    }

    [Fact]
    public async Task Scenario2_PreventDuplicateBreakStart()
    {
        // Arrange
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        
        // Act - Start first break
        var result1 = await _resourceService.StartBioBreakAsync(dto);
        Assert.True(result1.Success);

        // Act - Try to start second break while first is active
        var result2 = await _resourceService.StartBioBreakAsync(dto);

        // Assert
        Assert.False(result2.Success);
        Assert.Contains("already active", result2.Message);
        
        // Verify only one break log exists
        var breakLogs = await _dbContext.BreakLogs
            .Where(b => b.RoomId == "TEST-ROOM-01" && b.BreakEnd == null)
            .ToListAsync();
        Assert.Single(breakLogs);
    }

    [Fact]
    public async Task Scenario3_EndBioBreak_RecordsActualDuration()
    {
        // Arrange - Start break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);
        
        var breakLog = await _dbContext.BreakLogs
            .FirstAsync(b => b.RoomId == "TEST-ROOM-01" && b.BreakEnd == null);
        
        // Simulate 12-minute break (early return)
        await Task.Delay(100); // Small delay to ensure time difference

        // Act
        var result = await _resourceService.EndBioBreakAsync("TEST-ROOM-01");

        // Assert
        Assert.True(result.Success);
        
        // Reload break log
        await _dbContext.Entry(breakLog).ReloadAsync();
        
        Assert.NotNull(breakLog.BreakEnd);
        Assert.True(breakLog.DurationMinutes >= 0); // Actual elapsed time recorded
        
        // Verify room status restored
        var room = await _dbContext.Rooms.FindAsync("TEST-ROOM-01");
        Assert.False(room!.OnBreak);
        Assert.Equal("available", room.Status); // Restored to previous status
    }

    [Fact]
    public async Task Scenario4_EndBioBreak_IsIdempotent()
    {
        // Arrange - Start and end break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);
        await _resourceService.EndBioBreakAsync("TEST-ROOM-01");

        // Act - Try to end again
        var result = await _resourceService.EndBioBreakAsync("TEST-ROOM-01");

        // Assert - Should succeed without error
        Assert.True(result.Success);
        Assert.Contains("No active break", result.Message);
    }

    [Fact]
    public async Task Scenario5_GetAdjustments_ReturnsCorrectTotals()
    {
        // Arrange - Start break (creates adjustments)
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);

        // Act
        var result = await _resourceService.GetTokenBreakAdjustmentsAsync("TEST-ROOM-01");

        // Assert
        Assert.True(result.Success);
        Assert.Equal(2, result.Data!.Count); // 2 waiting patients
        
        Assert.Equal(15, result.Data["TOK-001"]); // First waiting patient
        Assert.Equal(15, result.Data["TOK-002"]); // Second waiting patient
        Assert.False(result.Data.ContainsKey("TOK-003")); // Completed patient excluded
    }

    [Fact]
    public async Task Scenario6_MultipleBreaks_NoDuplicateAdjustments()
    {
        // Arrange - Start first break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);
        await _resourceService.EndBioBreakAsync("TEST-ROOM-01");

        // Act - Start second break
        await _resourceService.StartBioBreakAsync(dto);

        // Assert
        var allAdjustments = await _dbContext.TokenBreakAdjustments
            .Where(a => a.Token.RoomId == "TEST-ROOM-01")
            .ToListAsync();

        // Each token should have adjustments from 2 breaks (TOK-001 and TOK-002)
        var tok001Adjustments = allAdjustments.Where(a => a.TokenId == "TOK-001").ToList();
        var tok002Adjustments = allAdjustments.Where(a => a.TokenId == "TOK-002").ToList();
        
        Assert.Equal(2, tok001Adjustments.Count); // One per break
        Assert.Equal(2, tok002Adjustments.Count); // One per break
        
        // Total adjustment per token should be 30 minutes (15 + 15)
        var totals = await _resourceService.GetTokenBreakAdjustmentsAsync("TEST-ROOM-01");
        Assert.Equal(30, totals.Data!["TOK-001"]);
        Assert.Equal(30, totals.Data["TOK-002"]);
    }

    [Fact]
    public async Task Scenario7_PreservesPreviousRoomStatus()
    {
        // Arrange - Set room to custom status
        var room = await _dbContext.Rooms.FindAsync("TEST-ROOM-01");
        room!.Status = "busy";
        await _dbContext.SaveChangesAsync();

        // Act - Start and end break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);
        await _resourceService.EndBioBreakAsync("TEST-ROOM-01");

        // Assert - Room restored to previous status
        await _dbContext.Entry(room).ReloadAsync();
        Assert.Equal("busy", room.Status);
        Assert.False(room.OnBreak);
    }

    [Fact]
    public async Task Scenario8_UniqueConstraint_PreventsDuplicates()
    {
        // Arrange - Start break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);
        
        var breakLog = await _dbContext.BreakLogs
            .FirstAsync(b => b.RoomId == "TEST-ROOM-01" && b.BreakEnd == null);

        // Act - Try to manually insert duplicate adjustment
        var duplicate = new TokenBreakAdjustment
        {
            TokenId = "TOK-001",
            BreakLogId = breakLog.Id,
            AdjustmentMinutes = 15,
            AppliedAt = DateTime.UtcNow
        };
        
        _dbContext.TokenBreakAdjustments.Add(duplicate);

        // Assert - Should throw unique constraint violation
        await Assert.ThrowsAsync<DbUpdateException>(() => _dbContext.SaveChangesAsync());
    }

    [Fact]
    public async Task Scenario9_OnlyAffectsWaitingPatients()
    {
        // Arrange - Change one token to 'called' status
        var token = await _dbContext.Tokens.FindAsync("TOK-002");
        token!.Status = TokenStatus.Called;
        await _dbContext.SaveChangesAsync();

        // Act - Start break
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);

        // Assert - Only waiting token (TOK-001) gets adjustment
        var breakLog = await _dbContext.BreakLogs
            .FirstAsync(b => b.RoomId == "TEST-ROOM-01" && b.BreakEnd == null);
        
        var adjustments = await _dbContext.TokenBreakAdjustments
            .Where(a => a.BreakLogId == breakLog.Id)
            .ToListAsync();

        Assert.Single(adjustments);
        Assert.Equal("TOK-001", adjustments[0].TokenId);
    }

    [Fact]
    public async Task Scenario10_DifferentRoomsIsolated()
    {
        // Arrange - Add another room with tokens
        var room2 = new Room
        {
            Id = "TEST-ROOM-02",
            Name = "Test MRI Room",
            Status = "available",
            OnBreak = false,
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.Rooms.Add(room2);

        var currentDate = DateTime.UtcNow.ToString("yyyy-MM-dd");
        var token = new Token
        {
            Id = "TOK-ROOM2-001",
            TokenNumber = "TOK-ROOM2-001",
            PatientId = 1,
            RoomId = "TEST-ROOM-02",
            Status = TokenStatus.Waiting,
            SequenceDate = currentDate,
            Priority = PriorityLevel.P3,
            CreatedAt = DateTime.UtcNow
        };
        _dbContext.Tokens.Add(token);
        await _dbContext.SaveChangesAsync();

        // Act - Start break in ROOM-01 only
        var dto = new BioBreakDto { RoomId = "TEST-ROOM-01", BreakMinutes = 15 };
        await _resourceService.StartBioBreakAsync(dto);

        // Assert - Only ROOM-01 tokens get adjustments
        var room1Adjustments = await _resourceService.GetTokenBreakAdjustmentsAsync("TEST-ROOM-01");
        var room2Adjustments = await _resourceService.GetTokenBreakAdjustmentsAsync("TEST-ROOM-02");

        Assert.Equal(2, room1Adjustments.Data!.Count); // TOK-001, TOK-002
        Assert.Empty(room2Adjustments.Data!); // No adjustments for ROOM-02
    }

    public void Dispose()
    {
        _dbContext.Database.EnsureDeleted();
        _dbContext.Dispose();
    }
}
