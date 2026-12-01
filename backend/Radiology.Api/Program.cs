using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Radiology.Application.Common;
using Radiology.Infrastructure;
using Radiology.Infrastructure.Data;
using Radiology.Infrastructure.Services;

var builder = WebApplication.CreateBuilder(args);

var port = Environment.GetEnvironmentVariable("PORT") ?? "5001";
builder.WebHost.UseUrls($"http://0.0.0.0:{port}");// 1. Add Controllers with JSON serialization options
builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        options.JsonSerializerOptions.PropertyNameCaseInsensitive = true;
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
    });

// 2. Add Infrastructure Services (DbContext, Repositories, Services)
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddHostedService<ScheduledTokenActivationService>();

// 3. Configure CORS for Angular frontend (desktop, local network/mobile & production)

builder.Services.AddCors(options =>
{
    options.AddPolicy("AllowAngularDev", policy =>
    {
        policy.WithOrigins(
            "http://localhost:50516",
            "http://127.0.0.1:50516",
            "http://localhost:4200",
            "http://127.0.0.1:4200",
            "http://192.168.0.3:50516",
            "http://192.168.0.3:4200",
            "http://192.168.0.5:50516",
            "http://192.168.0.5:4200",
            "http://192.168.0.7:50516",
            "http://192.168.0.7:4200",
            "http://192.168.0.9:50516",
            "http://192.168.0.9:4200",
            "https://radiology-management-system-delta.vercel.app",
            "https://radiology-nu.vercel.app"
        )
        .AllowAnyHeader()
        .AllowAnyMethod()
        .AllowCredentials();
    });
});

// 4. Configure JWT Authentication
var jwtSecret = builder.Configuration["Jwt:Secret"] ?? "TrichySRM_Radiology_Secure_JWT_Key_2026_Production!";
var key = Encoding.UTF8.GetBytes(jwtSecret);

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = false;
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(key),
        ValidateIssuer = false,
        ValidateAudience = false,
        ClockSkew = TimeSpan.Zero
    };
});

builder.Services.AddAuthorization();

// 5. Configure Swagger / OpenAPI with JWT Bearer support
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Trichy SRM Radiology Management API",
        Version = "v1",
        Description = "ASP.NET Core Web API for Trichy SRM Medical College Hospital & Research Centre Radiology Management & Workflow Optimization System"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "JWT Authorization header using the Bearer scheme. Example: \"Authorization: Bearer {token}\"",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Enable CORS immediately as top middleware for all requests (including preflight and errors)
app.UseCors("AllowAngularDev");

// 6. Global Exception Handling Middleware
app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (Exception ex)
    {
        var logger = context.RequestServices.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An unhandled exception occurred during request execution.");

        context.Response.ContentType = "application/json";
        context.Response.StatusCode = 500;

        var response = ApiResponse<string>.Fail("An unexpected server error occurred.", new List<string> { ex.Message });
        await context.Response.WriteAsync(JsonSerializer.Serialize(response));
    }
});

// 7. Enable Swagger in Development and Production for convenience
app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "SRM Radiology API v1");
    c.RoutePrefix = "swagger";
});

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

// 8. Auto-migrate and seed database on startup
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var logger = services.GetRequiredService<ILogger<Program>>();
    try
    {
        var db = services.GetRequiredService<RadiologyDbContext>();
        logger.LogInformation("Ensuring PostgreSQL database is created and migrated...");
        // Use migrations instead of EnsureCreated for proper schema management
        await db.Database.MigrateAsync();
        logger.LogInformation("Seeding initial development database records...");
        await DatabaseSeeder.SeedAsync(db);
        logger.LogInformation("Database initialization complete.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "An error occurred while initializing or seeding the database.");
    }
}

app.Run();
