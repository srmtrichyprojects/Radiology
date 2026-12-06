using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Primitives;
using Radiology.Application.DTOs;
using Radiology.Application.Interfaces;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;
using Radiology.Infrastructure.Data;
using Radiology.Infrastructure.Services;
using Xunit;

namespace Radiology.Tests;

public class BackendWorkflowTests
{
    private RadiologyDbContext CreateInMemoryDbContext()
    {
        var options = new DbContextOptionsBuilder<RadiologyDbContext>()
            .UseInMemoryDatabase(databaseName: $"RadiologyTestDb_{Guid.NewGuid()}")
            .Options;

        var db = new RadiologyDbContext(options);
        DatabaseSeeder.SeedAsync(db).GetAwaiter().GetResult();
        return db;
    }

    private class MockJwtService : IJwtService
    {
        public string GenerateAccessToken(User user) => $"mock_token_for_{user.Email}";
        public string GenerateRefreshToken() => "mock_refresh_token";
        public int? ValidateTokenAndGetUserId(string token) => 1;
    }

    private class MockEmailService : IEmailService
    {
        public Task<bool> SendEmailAsync(EmailMessage message) => Task.FromResult(true);
        public Task<bool> SendPasswordResetEmailAsync(string toEmail, string toName, string resetToken, string frontendUrl) => Task.FromResult(true);
    }

    private class MockConfiguration : IConfiguration
    {
        public string? this[string key] { get => null; set { } }
        public IEnumerable<IConfigurationSection> GetChildren() => Enumerable.Empty<IConfigurationSection>();
        public IChangeToken GetReloadToken() => new ConfigurationReloadToken();
        public IConfigurationSection GetSection(string key) => new MockConfigurationSection();
        
        private class ConfigurationReloadToken : IChangeToken
        {
            public bool HasChanged => false;
            public bool ActiveChangeCallbacks => false;
            public IDisposable RegisterChangeCallback(Action<object?> callback, object? state) => new NoOpDisposable();
            private class NoOpDisposable : IDisposable { public void Dispose() { } }
        }
        
        private class MockConfigurationSection : IConfigurationSection
        {
            public string? this[string key] { get => null; set { } }
            public string Key => string.Empty;
            public string Path => string.Empty;
            public string? Value { get => null; set { } }
            public IEnumerable<IConfigurationSection> GetChildren() => Enumerable.Empty<IConfigurationSection>();
            public IChangeToken GetReloadToken() => new ConfigurationReloadToken();
            public IConfigurationSection GetSection(string key) => this;
        }
    }

    // 1. Authentication Tests
    [Theory]
    [InlineData("clgworkspace22@gmail.com", "123456", "Admin")]
    [InlineData("admin.demo@radiology-srm.com", "123456", "Admin")]
    [InlineData("kavita@srm.com", "12345", "Receptionist")]
    [InlineData("hod@srmmc.com", "12345", "HOD")]
    [InlineData("pradeep@srmmc.com", "12345", "Radiologist")]
    [InlineData("karthikeyan@srmmc.com", "12345", "Radiologist")]
    public async Task Login_ValidCredentials_AllRoles_ReturnsSuccessWithJwt(string email, string password, string expectedRole)
    {
        using var db = CreateInMemoryDbContext();
        var authService = new AuthService(db, new MockJwtService(), new MockEmailService(), new MockConfiguration());

        var result = await authService.LoginAsync(new LoginRequestDto
        {
            Email = email,
            Password = password
        });

        Assert.True(result.Success);
        Assert.NotNull(result.Data);
        Assert.NotEmpty(result.Data.Token);
        Assert.Equal(expectedRole, result.Data.User.Role);
    }

    [Fact]
    public async Task Login_InvalidPassword_Fails()
    {
        using var db = CreateInMemoryDbContext();
        var authService = new AuthService(db, new MockJwtService(), new MockEmailService(), new MockConfiguration());

        var result = await authService.LoginAsync(new LoginRequestDto
        {
            Email = "clgworkspace22@gmail.com",
            Password = "WrongPassword999"
        });

        Assert.False(result.Success);
        Assert.Null(result.Data);
    }

    // 2. Patient CRUD Tests
    [Fact]
    public async Task Patient_CreateAndRetrieve_WorksCorrectly()
    {
        using var db = CreateInMemoryDbContext();
        var patientService = new PatientService(db);

        var createResult = await patientService.CreatePatientAsync(new CreatePatientDto
        {
            Name = "Vignesh Sundaram",
            Age = 35,
            Gender = "Male",
            Mobile = "9988776655",
            Email = "vignesh@srm.test",
            PatientSource = "Outpatient (OP)"
        });

        Assert.True(createResult.Success);
        Assert.NotNull(createResult.Data);
        Assert.NotEmpty(createResult.Data.Uhid);
        Assert.Equal("Vignesh Sundaram", createResult.Data.Name);

        // Fetch by UHID
        var getResult = await patientService.GetPatientByUhidAsync(createResult.Data.Uhid);
        Assert.True(getResult.Success);
        Assert.Equal("Vignesh Sundaram", getResult.Data!.Name);
    }

    // 3. Token Generation and Queue Lifecycle Tests
    [Fact]
    public async Task Token_GenerateAndProgressLifecycle_WorksCorrectly()
    {
        using var db = CreateInMemoryDbContext();
        var tokenService = new TokenService(db);
        var queueService = new QueueService(db, tokenService);

        // 1. Generate Token
        var genResult = await tokenService.GenerateTokenAsync(new GenerateTokenRequestDto
        {
            PatientName = "Geetha Raman",
            Age = 40,
            Gender = "Female",
            ModalityId = "ultrasound",
            ProtocolId = "usg-abd",
            Priority = "P2"
        });

        Assert.True(genResult.Success);
        Assert.NotNull(genResult.Data);
        var tokenId = genResult.Data.Id;
        Assert.Equal("waiting", genResult.Data.Status);
        Assert.True(genResult.Data.TokenNumber.StartsWith("USG-") || genResult.Data.TokenNumber.StartsWith("ULT-"));

        // 2. Call Patient
        var callResult = await queueService.CallPatientAsync(new CallPatientDto
        {
            TokenId = tokenId,
            RoomId = "room-usg101"
        });
        Assert.True(callResult.Success);
        var calledToken = await tokenService.GetTokenByIdAsync(tokenId);
        Assert.Equal("called", calledToken.Data!.Status);

        // 3. Start Scan
        var startResult = await queueService.StartScanAsync(tokenId);
        Assert.True(startResult.Success);
        var activeToken = await tokenService.GetTokenByIdAsync(tokenId);
        Assert.Equal("active", activeToken.Data!.Status);
        Assert.NotNull(activeToken.Data.TimeStarted);

        // 4. Complete Scan
        var completeResult = await queueService.CompleteScanAsync(tokenId);
        Assert.True(completeResult.Success);
        var completedToken = await tokenService.GetTokenByIdAsync(tokenId);
        Assert.Equal("completed", completedToken.Data!.Status);
    }

    // 4. Priority Update & Room Transfer Tests
    [Fact]
    public async Task Queue_SetPriorityAndTransferRoom_WorksCorrectly()
    {
        using var db = CreateInMemoryDbContext();
        var tokenService = new TokenService(db);
        var queueService = new QueueService(db, tokenService);

        var token = await db.Tokens.FirstAsync(t => t.Status == TokenStatus.Waiting);

        // Update priority to P1 (Emergency)
        var prioResult = await queueService.SetPriorityAsync(new UpdatePriorityDto
        {
            TokenId = token.Id,
            Priority = "P1",
            Reason = "Severe acute trauma"
        }, "Chief Doctor");

        Assert.True(prioResult.Success);
        var updated = await tokenService.GetTokenByIdAsync(token.Id);
        Assert.Equal("P1", updated.Data!.Priority);

        // Transfer room
        var transferResult = await queueService.TransferQueueAsync(new TransferQueueDto
        {
            TokenIds = new List<string> { token.Id },
            DestinationRoomId = "room-ct301"
        }, "Staff");

        Assert.True(transferResult.Success);
        var transferred = await tokenService.GetTokenByIdAsync(token.Id);
        Assert.Equal("room-ct301", transferred.Data!.RoomId);
    }

    // 5. Bio-Break and Machine Lock Tests
    [Fact]
    public async Task Resources_BioBreakAndLockMachine_WorksCorrectly()
    {
        using var db = CreateInMemoryDbContext();
        var resourceService = new ResourceService(db, NullLogger<ResourceService>.Instance);

        // Start Bio-Break
        var startBreak = await resourceService.StartBioBreakAsync(new BioBreakDto
        {
            RoomId = "room-usg101",
            DoctorName = "Dr. Rajesh Kumar",
            BreakMinutes = 10
        });
        Assert.True(startBreak.Success);

        var room = await resourceService.GetRoomByIdAsync("room-usg101");
        Assert.True(room.Data!.OnBreak);
        Assert.Equal("maintenance", room.Data.Status);

        // End Bio-Break
        var endBreak = await resourceService.EndBioBreakAsync("room-usg101");
        Assert.True(endBreak.Success);
        var roomAfter = await resourceService.GetRoomByIdAsync("room-usg101");
        Assert.False(roomAfter.Data!.OnBreak);
        Assert.Equal("available", roomAfter.Data.Status);

        // Lock Machine
        var lockResult = await resourceService.SetMachineLockAsync("MCH-USG-01", new SetMachineLockDto
        {
            Locked = true,
            Reason = "Sensor recalibration"
        });
        Assert.True(lockResult.Success);
        var machine = await resourceService.GetMachineByIdAsync("MCH-USG-01");
        Assert.Equal("locked", machine.Data!.Status);
    }

    // 6. Consultation Workflow Tests
    [Fact]
    public async Task Consultation_SendAcceptComplete_WorksCorrectly()
    {
        using var db = CreateInMemoryDbContext();
        var consultService = new ConsultationService(db, NullLogger<ConsultationService>.Instance);

        // Send request
        var sendResult = await consultService.SendRequestAsync(new ConsultationRequestDto
        {
            FromDoctorId = "DOC001",
            FromDoctorName = "Dr. S. Karthikeyan",
            FromRoomId = "room-xray201",
            FromRoomName = "X-Ray Room 1",
            ToDoctorId = "DOC002",
            ToDoctorName = "Dr. Priya Sharma",
            PatientId = 1,
            TokenNumber = "T-001",
            PatientName = "Rajesh Kumar",
            Protocol = "X-Ray Chest PA",
            Notes = "Suspicious opacity in right apex, please review."
        });

        Assert.True(sendResult.Success);
        Assert.NotNull(sendResult.Data);
        var reqId = sendResult.Data.Id;

        // Fetch requests for Dr. Priya Sharma (DOC002)
        var doctorRequests = await consultService.GetRequestsForDoctorAsync("DOC002");
        Assert.True(doctorRequests.Success);
        Assert.Contains(doctorRequests.Data!, r => r.Id == reqId);

        // Accept request
        var acceptResult = await consultService.UpdateStatusAsync(reqId, "in_consultation");
        Assert.True(acceptResult.Success);

        // Complete request
        var completeResult = await consultService.UpdateStatusAsync(reqId, "completed");
        Assert.True(completeResult.Success);
    }
}
