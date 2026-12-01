using Microsoft.EntityFrameworkCore;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;

namespace Radiology.Infrastructure.Data;

public class RadiologyDbContext : DbContext
{
    public RadiologyDbContext(DbContextOptions<RadiologyDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<LoginLog> LoginLogs => Set<LoginLog>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Modality> Modalities => Set<Modality>();
    public DbSet<ScanProtocol> ScanProtocols => Set<ScanProtocol>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<Machine> Machines => Set<Machine>();
    public DbSet<MachineLockRequest> MachineLockRequests => Set<MachineLockRequest>();
    public DbSet<Token> Tokens => Set<Token>();
    public DbSet<QueueHistory> QueueHistories => Set<QueueHistory>();
    public DbSet<PriorityChange> PriorityChanges => Set<PriorityChange>();
    public DbSet<WorkLog> WorkLogs => Set<WorkLog>();
    public DbSet<BreakLog> BreakLogs => Set<BreakLog>();
    public DbSet<ConsultationRequest> ConsultationRequests => Set<ConsultationRequest>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<TokenBreakAdjustment> TokenBreakAdjustments => Set<TokenBreakAdjustment>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // User
        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("users");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Email).IsRequired().HasMaxLength(150);
            entity.HasIndex(e => e.Email).IsUnique();
            entity.Property(e => e.Role).HasConversion<string>();
        });

        // RefreshToken
        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.ToTable("RefreshTokens");
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.User)
                  .WithMany(u => u.RefreshTokens)
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // LoginLog
        modelBuilder.Entity<LoginLog>(entity =>
        {
            entity.ToTable("LoginLogs");
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.User)
                  .WithMany(u => u.LoginLogs)
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // AuditLog
        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.ToTable("AuditLogs");
            entity.HasKey(e => e.Id);
        });

        // Patient
        modelBuilder.Entity<Patient>(entity =>
        {
            entity.ToTable("patients");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Uhid).IsRequired().HasMaxLength(50);
            entity.HasIndex(e => e.Uhid);
        });

        // Modality
        modelBuilder.Entity<Modality>(entity =>
        {
            entity.ToTable("modalities");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).HasMaxLength(50);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
        });

        // ScanProtocol
        modelBuilder.Entity<ScanProtocol>(entity =>
        {
            entity.ToTable("scan_protocols");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).HasMaxLength(50);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(150);
            entity.HasOne(e => e.Modality)
                  .WithMany(m => m.Protocols)
                  .HasForeignKey(e => e.ModalityId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // Room
        modelBuilder.Entity<Room>(entity =>
        {
            entity.ToTable("rooms");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).HasMaxLength(50);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
        });

        // Machine
        modelBuilder.Entity<Machine>(entity =>
        {
            entity.ToTable("machines");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Id).HasMaxLength(50);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(150);
            entity.HasOne(e => e.AssignedRoom)
                  .WithMany(r => r.Machines)
                  .HasForeignKey(e => e.AssignedRoomId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // MachineLockRequest
        modelBuilder.Entity<MachineLockRequest>(entity =>
        {
            entity.ToTable("machine_lock_requests");
            entity.HasKey(e => e.RequestId);
        });

        // Token
        modelBuilder.Entity<Token>(entity =>
        {
            entity.ToTable("tokens");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.TokenNumber).IsRequired().HasMaxLength(50);
            entity.HasIndex(e => e.TokenNumber);
            entity.HasIndex(e => e.SequenceDate);
            entity.HasIndex(e => e.Status);
            entity.Property(e => e.Priority).HasConversion<string>();
            entity.Property(e => e.Status).HasConversion(
                v => v.ToString().ToLower(),
                v => ParseTokenStatus(v)
            );

            entity.HasOne(e => e.Patient)
                  .WithMany(p => p.Tokens)
                  .HasForeignKey(e => e.PatientId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.Room)
                  .WithMany(r => r.Tokens)
                  .HasForeignKey(e => e.RoomId)
                  .OnDelete(DeleteBehavior.SetNull);

            entity.HasOne(e => e.Machine)
                  .WithMany(m => m.Tokens)
                  .HasForeignKey(e => e.MachineId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // QueueHistory
        modelBuilder.Entity<QueueHistory>(entity =>
        {
            entity.ToTable("QueueHistories");
            entity.HasKey(e => e.Id);
        });

        // PriorityChange
        modelBuilder.Entity<PriorityChange>(entity =>
        {
            entity.ToTable("PriorityChanges");
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.Token)
                  .WithMany(t => t.PriorityChanges)
                  .HasForeignKey(e => e.TokenId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // WorkLog
        modelBuilder.Entity<WorkLog>(entity =>
        {
            entity.ToTable("WorkLogs");
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.User)
                  .WithMany(u => u.WorkLogs)
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.SetNull);
        });

        // BreakLog
        modelBuilder.Entity<BreakLog>(entity =>
        {
            entity.ToTable("BreakLogs");
            entity.HasKey(e => e.Id);
            entity.HasOne(e => e.User)
                  .WithMany(u => u.BreakLogs)
                  .HasForeignKey(e => e.UserId)
                  .OnDelete(DeleteBehavior.Cascade);
        });

        // ConsultationRequest
        modelBuilder.Entity<ConsultationRequest>(entity =>
        {
            entity.ToTable("consultation_requests");
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Status).HasConversion(
                v => v.ToString().ToLower(),
                v => ParseDiscussionStatus(v)
            );
        });

        // Notification
        modelBuilder.Entity<Notification>(entity =>
        {
            entity.ToTable("notifications");
            entity.HasKey(e => e.Id);
        });

        // TokenBreakAdjustment
        modelBuilder.Entity<TokenBreakAdjustment>(entity =>
        {
            entity.ToTable("token_break_adjustments");
            entity.HasKey(e => e.Id);
            
            // Unique constraint: one adjustment per token per break
            entity.HasIndex(e => new { e.TokenId, e.BreakLogId })
                  .IsUnique()
                  .HasDatabaseName("IX_token_break_adjustments_token_break");
            
            // Foreign key to Token - RESTRICT to preserve history if token deleted
            entity.HasOne(e => e.Token)
                  .WithMany()
                  .HasForeignKey(e => e.TokenId)
                  .OnDelete(DeleteBehavior.Restrict);
                  
            // Foreign key to BreakLog - CASCADE when break log is deleted
            entity.HasOne(e => e.BreakLog)
                  .WithMany()
                  .HasForeignKey(e => e.BreakLogId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }

    private static TokenStatus ParseTokenStatus(string value)
    {
        return value.ToLower() switch
        {
            "waiting" => TokenStatus.Waiting,
            "called" => TokenStatus.Called,
            "active" => TokenStatus.Active,
            "completed" => TokenStatus.Completed,
            "no-show" => TokenStatus.NoShow,
            "noshow" => TokenStatus.NoShow,
            "scheduled" => TokenStatus.Scheduled,
            "pending" => TokenStatus.Pending,
            _ => TokenStatus.Waiting
        };
    }

    private static DiscussionStatus ParseDiscussionStatus(string value)
    {
        return value.ToLower() switch
        {
            "pending" => DiscussionStatus.Pending,
            "accepted" => DiscussionStatus.Accepted,
            "reassigned" => DiscussionStatus.Reassigned,
            "in_consultation" => DiscussionStatus.InConsultation,
            "inconsultation" => DiscussionStatus.InConsultation,
            "completed" => DiscussionStatus.Completed,
            "rejected" => DiscussionStatus.Rejected,
            _ => DiscussionStatus.Pending
        };
    }
}
