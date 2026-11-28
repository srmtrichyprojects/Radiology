using BCrypt.Net;
using Microsoft.EntityFrameworkCore;
using Radiology.Domain.Entities;
using Radiology.Domain.Enums;

namespace Radiology.Infrastructure.Data;

public static class DatabaseSeeder
{
    public static async Task SeedAsync(RadiologyDbContext db)
    {
        // 1. Modalities
        if (!await db.Modalities.AnyAsync())
        {
            var modalities = new List<Modality>
            {
                new() { Id = "ultrasound", Name = "Ultrasound", Color = "#176B5B" },
                new() { Id = "ct", Name = "CT", Color = "#2563eb" },
                new() { Id = "mri", Name = "MRI", Color = "#7c3aed" },
                new() { Id = "xray", Name = "X-Ray", Color = "#dc2626" },
                new() { Id = "mammogram", Name = "Mammogram", Color = "#ec4899" },
                new() { Id = "doppler", Name = "Doppler", Color = "#d97706" }
            };
            db.Modalities.AddRange(modalities);
            await db.SaveChangesAsync();
        }

        // 2. Protocols
        if (!await db.ScanProtocols.AnyAsync())
        {
            var protocols = new List<ScanProtocol>
            {
                // Ultrasound
                new() { Id = "usg-abd", Name = "USG Abdomen", Duration = 20, ModalityId = "ultrasound" },
                new() { Id = "usg-pelvis", Name = "USG Pelvis", Duration = 20, ModalityId = "ultrasound" },
                new() { Id = "growth-scan", Name = "Growth Scan", Duration = 25, ModalityId = "ultrasound" },
                new() { Id = "nt-scan", Name = "NT Scan", Duration = 30, ModalityId = "ultrasound" },
                new() { Id = "anomaly-scan", Name = "Anomaly Scan", Duration = 40, ModalityId = "ultrasound" },
                // CT
                new() { Id = "ct-brain", Name = "CT Brain", Duration = 10, ModalityId = "ct" },
                new() { Id = "ct-chest", Name = "CT Chest", Duration = 15, ModalityId = "ct" },
                new() { Id = "ct-abdomen", Name = "CT Abdomen", Duration = 25, ModalityId = "ct" },
                new() { Id = "ct-kub", Name = "CT KUB", Duration = 15, ModalityId = "ct" },
                // MRI
                new() { Id = "mri-brain", Name = "MRI Brain", Duration = 35, ModalityId = "mri" },
                new() { Id = "mri-spine", Name = "MRI Spine", Duration = 30, ModalityId = "mri" },
                new() { Id = "mri-knee", Name = "MRI Knee", Duration = 25, ModalityId = "mri" },
                new() { Id = "mri-abdomen", Name = "MRI Abdomen", Duration = 30, ModalityId = "mri" },
                // X-Ray
                new() { Id = "xray-chest-pa", Name = "X-Ray Chest PA", Duration = 5, ModalityId = "xray" },
                new() { Id = "xray-hand", Name = "X-Ray Hand", Duration = 5, ModalityId = "xray" },
                new() { Id = "xray-spine", Name = "X-Ray Spine", Duration = 10, ModalityId = "xray" },
                new() { Id = "xray-pelvis", Name = "X-Ray Pelvis", Duration = 10, ModalityId = "xray" },
                // Mammogram
                new() { Id = "mammo-bilateral", Name = "Bilateral Mammogram", Duration = 15, ModalityId = "mammogram" },
                new() { Id = "mammo-unilateral", Name = "Unilateral Mammogram", Duration = 10, ModalityId = "mammogram" },
                new() { Id = "mammo-screening", Name = "Screening Mammogram", Duration = 15, ModalityId = "mammogram" },
                // Doppler
                new() { Id = "doppler-arterial", Name = "Arterial Doppler", Duration = 25, ModalityId = "doppler" },
                new() { Id = "doppler-venous", Name = "Venous Doppler", Duration = 20, ModalityId = "doppler" },
                new() { Id = "doppler-carotid", Name = "Carotid Doppler", Duration = 25, ModalityId = "doppler" },
                new() { Id = "doppler-renal", Name = "Renal Doppler", Duration = 25, ModalityId = "doppler" }
            };
            db.ScanProtocols.AddRange(protocols);
            await db.SaveChangesAsync();
        }

        // 3. Rooms
        if (!await db.Rooms.AnyAsync())
        {
            var rooms = new List<Room>
            {
                new() { Id = "room-usg101", Name = "USG101", Modality = "ultrasound", Status = "occupied", Radiologist = "Dr. Rajesh Kumar" },
                new() { Id = "room-xray201", Name = "X-Ray Room 1", Modality = "xray", Status = "available", Radiologist = "Dr. S. Karthikeyan" },
                new() { Id = "room-ct301", Name = "CT301", Modality = "ct", Status = "occupied", Radiologist = "Dr. Arun Patel" },
                new() { Id = "room-mri401", Name = "MRI401", Modality = "mri", Status = "available", Radiologist = "Dr. Meena Iyer" },
                new() { Id = "room-mam501", Name = "MAM501", Modality = "mammogram", Status = "available", Radiologist = "Dr. Anand" },
                new() { Id = "room-dop601", Name = "DOP601", Modality = "doppler", Status = "available", Radiologist = "Dr. Rajesh Kumar" }
            };
            db.Rooms.AddRange(rooms);
            await db.SaveChangesAsync();
        }

        // 4. Machines
        if (!await db.Machines.AnyAsync())
        {
            var machines = new List<Machine>
            {
                new() { Id = "MCH-USG-01", Name = "GE Voluson E10 Ultrasound", Modality = "ultrasound", Room = "USG101", AssignedRoomId = "room-usg101", Status = "active", Doctor = "Dr. Rajesh Kumar", Nurse = "Anita Desai", Assistant = "Suresh Menon", MaxPatients = 20, QueueCapacity = 8 },
                new() { Id = "MCH-XR-01", Name = "Siemens Digital X-Ray", Modality = "xray", Room = "X-Ray Room 1", AssignedRoomId = "room-xray201", Status = "active", Doctor = "Dr. S. Karthikeyan", Nurse = "Anita Desai", Assistant = "Suresh Menon", MaxPatients = 30, QueueCapacity = 10 },
                new() { Id = "MCH-CT-01", Name = "Siemens SOMATOM Force 128-Slice CT", Modality = "ct", Room = "CT301", AssignedRoomId = "room-ct301", Status = "active", Doctor = "Dr. Arun Patel", Nurse = "Deepa Krishnan", Assistant = "Suresh Menon", MaxPatients = 15, QueueCapacity = 5 },
                new() { Id = "MCH-MRI-01", Name = "Siemens MAGNETOM Vida 3T MRI", Modality = "mri", Room = "MRI401", AssignedRoomId = "room-mri401", Status = "active", Doctor = "Dr. Meena Iyer", Nurse = "Deepa Krishnan", Assistant = "Anita Desai", MaxPatients = 12, QueueCapacity = 4 },
                new() { Id = "MCH-MAM-01", Name = "Hologic Mammography", Modality = "mammogram", Room = "MAM501", AssignedRoomId = "room-mam501", Status = "active", Doctor = "Dr. Anand", Nurse = "Anita Desai", Assistant = "Deepa Krishnan", MaxPatients = 16, QueueCapacity = 6 },
                new() { Id = "MCH-DOP-01", Name = "GE Logiq E10 Color Doppler", Modality = "doppler", Room = "DOP601", AssignedRoomId = "room-dop601", Status = "active", Doctor = "Dr. Rajesh Kumar", Nurse = "Anita Desai", Assistant = "Suresh Menon", MaxPatients = 18, QueueCapacity = 6 }
            };
            db.Machines.AddRange(machines);
            await db.SaveChangesAsync();
        }

        // 5. Users with Seed Accounts for all 4 Roles
        if (!await db.Users.AnyAsync())
        {
            var users = new List<User>
            {
                // Admin (supports password '123456' as well as 'Admin@123')
                new()
                {
                    Id = 38,
                    EmployeeId = "EMP-038",
                    Name = "System Admin",
                    Email = "clgworkspace22@gmail.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                    Role = UserRole.Admin,
                    Department = "IT / Administration",
                    Phone = "9876543238",
                    IsActive = true
                },
                new()
                {
                    Id = 39,
                    EmployeeId = "EMP-039",
                    Name = "Demo Admin",
                    Email = "admin.demo@radiology-srm.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("123456"),
                    Role = UserRole.Admin,
                    Department = "IT / Administration",
                    Phone = "9876543239",
                    IsActive = true
                },
                // Receptionist (supports password '12345' as well as 'Reception@123')
                new()
                {
                    Id = 101,
                    EmployeeId = "EMP-REC",
                    Name = "Kavita",
                    Email = "kavita@srm.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Receptionist,
                    Department = "Front Desk",
                    Phone = "9876543217",
                    IsActive = true
                },
                // HOD
                new()
                {
                    Id = 102,
                    EmployeeId = "EMP-HOD",
                    DoctorId = "DOC037",
                    Name = "Dr. L. Meenakshi (HOD)",
                    Email = "hod@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.HOD,
                    Department = "Radiology",
                    Phone = "9876543200",
                    AverageScansPerDay = 15,
                    IsActive = true
                },
                // Radiologist Pradeep
                new()
                {
                    Id = 103,
                    EmployeeId = "EMP-RAD",
                    DoctorId = "DOC010",
                    Name = "Pradeep",
                    Email = "pradeep@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Radiologist,
                    Department = "Radiology",
                    Phone = "9876543210",
                    AssignedRoom = "room-xray201",
                    AverageScansPerDay = 25,
                    IsActive = true
                },
                // Radiologist Dr. S. Karthikeyan
                new()
                {
                    Id = 1,
                    EmployeeId = "EMP-001",
                    DoctorId = "DOC001",
                    Name = "Dr. S. Karthikeyan",
                    Email = "karthikeyan@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Radiologist,
                    Department = "Radiology",
                    Phone = "9876543201",
                    AssignedRoom = "room-xray201",
                    AverageScansPerDay = 20,
                    IsActive = true
                },
                new()
                {
                    Id = 2,
                    EmployeeId = "EMP-002",
                    DoctorId = "DOC002",
                    Name = "Dr. Priya Sharma",
                    Email = "priya.doc@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Radiologist,
                    Department = "Radiology",
                    Phone = "9876543202",
                    AssignedRoom = "room-usg101",
                    AverageScansPerDay = 22,
                    IsActive = true
                },
                new()
                {
                    Id = 3,
                    EmployeeId = "EMP-003",
                    DoctorId = "DOC003",
                    Name = "Dr. Arun Patel",
                    Email = "arun.doc@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Radiologist,
                    Department = "Radiology",
                    Phone = "9876543203",
                    AssignedRoom = "room-ct301",
                    AverageScansPerDay = 20,
                    IsActive = true
                },
                // Nurse
                new()
                {
                    Id = 11,
                    EmployeeId = "EMP-011",
                    Name = "Anita Devi",
                    Email = "anita.nurse@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Nurse,
                    Department = "Radiology",
                    Phone = "9876543211",
                    IsActive = true
                },
                new()
                {
                    Id = 12,
                    EmployeeId = "EMP-012",
                    Name = "Deepa Krishnan",
                    Email = "deepa.nurse@srmmc.com",
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword("12345"),
                    Role = UserRole.Nurse,
                    Department = "Radiology",
                    Phone = "9876543212",
                    IsActive = true
                }
            };

            db.Users.AddRange(users);
            await db.SaveChangesAsync();
        }

        // 6. Patients
        if (!await db.Patients.AnyAsync())
        {
            var patients = new List<Patient>
            {
                new() { Id = 1, Uhid = "UHID-2024-001", Name = "Rajesh Kumar", Age = 45, Gender = "Male", Mobile = "9876543210", Email = "rajesh.k@email.com", Address = "12, MG Road, Chennai" },
                new() { Id = 2, Uhid = "UHID-2024-002", Name = "Priya Sharma", Age = 32, Gender = "Female", Mobile = "9876543211", Email = "priya.s@email.com", Address = "45, Anna Nagar, Chennai" },
                new() { Id = 3, Uhid = "UHID-2024-003", Name = "Suresh Menon", Age = 58, Gender = "Male", Mobile = "9876543212", Email = "suresh.m@email.com", Address = "78, T Nagar, Chennai" },
                new() { Id = 4, Uhid = "UHID-2024-004", Name = "Anita Desai", Age = 28, Gender = "Female", Mobile = "9876543213", Email = "anita.d@email.com", Address = "23, Adyar, Chennai" },
                new() { Id = 5, Uhid = "UHID-2024-005", Name = "Mohan Das", Age = 65, Gender = "Male", Mobile = "9876543214", Email = "mohan.d@email.com", Address = "56, Mylapore, Chennai" },
                new() { Id = 6, Uhid = "UHID-2024-006", Name = "Kavita Nair", Age = 41, Gender = "Female", Mobile = "9876543215", Email = "kavita.n@email.com", Address = "89, Velachery, Chennai" },
                new() { Id = 7, Uhid = "UHID-2024-007", Name = "Arjun Patel", Age = 35, Gender = "Male", Mobile = "9876543216", Email = "arjun.p@email.com", Address = "34, Guindy, Chennai" },
                new() { Id = 8, Uhid = "UHID-2024-008", Name = "Deepa Krishnan", Age = 52, Gender = "Female", Mobile = "9876543217", Email = "deepa.k@email.com", Address = "67, Besant Nagar, Chennai" },
                new() { Id = 9, Uhid = "UHID-2024-009", Name = "Vikram Singh", Age = 39, Gender = "Male", Mobile = "9876543218", Email = "vikram.s@email.com", Address = "12, Nungambakkam, Chennai" },
                new() { Id = 10, Uhid = "UHID-2024-010", Name = "Meera Iyer", Age = 47, Gender = "Female", Mobile = "9876543219", Email = "meera.i@email.com", Address = "45, Kodambakkam, Chennai" }
            };
            db.Patients.AddRange(patients);
            await db.SaveChangesAsync();
        }

        // 7. Tokens & Queue Entries
        if (!await db.Tokens.AnyAsync())
        {
            var todayStr = DateTime.UtcNow.ToString("yyyy-MM-dd");
            var tokens = new List<Token>
            {
                new()
                {
                    Id = "tok-001",
                    TokenNumber = "T-001",
                    PatientId = 2,
                    RoomId = "room-usg101",
                    MachineId = "MCH-USG-01",
                    ModalityId = "ultrasound",
                    ProtocolId = "usg-abd",
                    Priority = PriorityLevel.P3,
                    Status = TokenStatus.Active,
                    TimeStarted = DateTime.UtcNow.AddMinutes(-10).ToString("HH:mm"),
                    EstimatedWait = "In Progress",
                    SequenceDate = todayStr,
                    DoctorId = "DOC001"
                },
                new()
                {
                    Id = "tok-002",
                    TokenNumber = "T-003",
                    PatientId = 6,
                    RoomId = "room-usg101",
                    MachineId = "MCH-USG-01",
                    ModalityId = "ultrasound",
                    ProtocolId = "nt-scan",
                    Priority = PriorityLevel.P1,
                    Status = TokenStatus.Called,
                    EstimatedWait = "Next",
                    SequenceDate = todayStr,
                    DoctorId = "DOC001"
                },
                new()
                {
                    Id = "tok-003",
                    TokenNumber = "T-005",
                    PatientId = 7,
                    RoomId = "room-usg101",
                    MachineId = "MCH-USG-01",
                    ModalityId = "ultrasound",
                    ProtocolId = "growth-scan",
                    Priority = PriorityLevel.P2,
                    Status = TokenStatus.Waiting,
                    EstimatedWait = "~18 min",
                    SequenceDate = todayStr,
                    DoctorId = "DOC001"
                },
                new()
                {
                    Id = "tok-004",
                    TokenNumber = "T-008",
                    PatientId = 8,
                    RoomId = "room-xray201",
                    MachineId = "MCH-XR-01",
                    ModalityId = "xray",
                    ProtocolId = "xray-chest-pa",
                    Priority = PriorityLevel.P3,
                    Status = TokenStatus.Waiting,
                    EstimatedWait = "~10 min",
                    SequenceDate = todayStr,
                    DoctorId = "DOC010"
                },
                new()
                {
                    Id = "tok-005",
                    TokenNumber = "T-012",
                    PatientId = 1,
                    RoomId = "room-ct301",
                    MachineId = "MCH-CT-01",
                    ModalityId = "ct",
                    ProtocolId = "ct-brain",
                    Priority = PriorityLevel.P1,
                    Status = TokenStatus.Active,
                    TimeStarted = DateTime.UtcNow.AddMinutes(-5).ToString("HH:mm"),
                    EstimatedWait = "In Progress",
                    SequenceDate = todayStr,
                    DoctorId = "DOC003"
                },
                new()
                {
                    Id = "tok-006",
                    TokenNumber = "T-015",
                    PatientId = 3,
                    RoomId = "room-mri401",
                    MachineId = "MCH-MRI-01",
                    ModalityId = "mri",
                    ProtocolId = "mri-brain",
                    Priority = PriorityLevel.P2,
                    Status = TokenStatus.Waiting,
                    EstimatedWait = "~30 min",
                    SequenceDate = todayStr,
                    DoctorId = "DOC002"
                },
                // Historical / Completed Tokens for statistics
                new()
                {
                    Id = "tok-021",
                    TokenNumber = "T-021",
                    PatientId = 4,
                    ModalityId = "ultrasound",
                    ProtocolId = "usg-pelvis",
                    Priority = PriorityLevel.P3,
                    Status = TokenStatus.Waiting,
                    SequenceDate = "2026-10-26"
                },
                new()
                {
                    Id = "tok-022",
                    TokenNumber = "T-022",
                    PatientId = 5,
                    ModalityId = "mri",
                    ProtocolId = "mri-spine",
                    Priority = PriorityLevel.P2,
                    Status = TokenStatus.Completed,
                    SequenceDate = "2026-10-29"
                },
                new()
                {
                    Id = "tok-023",
                    TokenNumber = "T-023",
                    PatientId = 9,
                    ModalityId = "ct",
                    ProtocolId = "ct-chest",
                    Priority = PriorityLevel.P3,
                    Status = TokenStatus.Waiting,
                    SequenceDate = "2026-10-29"
                },
                new()
                {
                    Id = "tok-024",
                    TokenNumber = "T-024",
                    PatientId = 10,
                    ModalityId = "xray",
                    ProtocolId = "xray-hand",
                    Priority = PriorityLevel.P2,
                    Status = TokenStatus.Waiting,
                    SequenceDate = "2026-10-30"
                },
                new()
                {
                    Id = "tok-025",
                    TokenNumber = "T-025",
                    PatientId = 1,
                    ModalityId = "ultrasound",
                    ProtocolId = "usg-abd",
                    Priority = PriorityLevel.P3,
                    Status = TokenStatus.Waiting,
                    SequenceDate = "2026-11-06"
                }
            };
            db.Tokens.AddRange(tokens);
            await db.SaveChangesAsync();
        }

        // 8. Consultation Requests
        if (!await db.ConsultationRequests.AnyAsync())
        {
            var requests = new List<ConsultationRequest>
            {
                new()
                {
                    Id = "req-001",
                    Type = "expert_discussion",
                    FromDoctorId = "DOC001",
                    FromDoctorName = "Dr. S. Karthikeyan",
                    FromRoomId = "room-usg101",
                    FromRoomName = "USG101",
                    ToDoctorId = "DOC002",
                    ToDoctorName = "Dr. Priya Sharma",
                    PatientId = 6,
                    TokenNumber = "T-003",
                    PatientName = "Kavita Nair",
                    Protocol = "NT Scan",
                    Notes = "Please review complex fetal nuchal translucency measurement and ductus venosus flow.",
                    Status = DiscussionStatus.Pending,
                    TimestampStr = "10:15 AM"
                },
                new()
                {
                    Id = "req-002",
                    Type = "expert_discussion",
                    FromDoctorId = "DOC003",
                    FromDoctorName = "Dr. Arun Patel",
                    FromRoomId = "room-ct301",
                    FromRoomName = "CT301",
                    ToDoctorId = "DOC001",
                    ToDoctorName = "Dr. S. Karthikeyan",
                    PatientId = 4,
                    TokenNumber = "T-030",
                    PatientName = "SANJAY RAO",
                    Protocol = "CT Brain",
                    Notes = "Urgent second opinion on suspected subarachnoid hemorrhage vs artifact.",
                    Status = DiscussionStatus.Pending,
                    TimestampStr = "09:45 AM"
                }
            };
            db.ConsultationRequests.AddRange(requests);
            await db.SaveChangesAsync();
        }

        // 9. Work Logs
        if (!await db.WorkLogs.AnyAsync())
        {
            var workLogs = new List<WorkLog>
            {
                new() { DoctorId = "EMP-REC", DoctorName = "Kavita", Date = "25-11-2026", LoginTime = "08:30 AM", LogoutTime = "Active", TotalHours = 0.93, PatientsScanned = 0 },
                new() { DoctorId = "EMP-HOD", DoctorName = "HOD", Date = "25-11-2026", LoginTime = "09:18 AM", LogoutTime = "09:30 AM", TotalHours = 0.2, PatientsScanned = 0 },
                new() { DoctorId = "EMP-RAD", DoctorName = "Pradeep", Date = "24-11-2026", LoginTime = "05:06 PM", LogoutTime = "09:08 PM", TotalHours = 4.03, PatientsScanned = 7 },
                new() { DoctorId = "EMP-ADMIN", DoctorName = "Admin User", Date = "24-11-2026", LoginTime = "02:22 PM", LogoutTime = "Active", TotalHours = 20.06, PatientsScanned = 0 }
            };
            db.WorkLogs.AddRange(workLogs);
            await db.SaveChangesAsync();
        }

        // 10. Audit Logs
        if (!await db.AuditLogs.AnyAsync())
        {
            var auditLogs = new List<AuditLog>
            {
                new() { Action = "Bio Break Ended", TargetType = "Room", TargetId = "room-xray201", PerformedBy = "Pradeep", PerformedByRole = "Radiologist", DetailsJson = "Confirmed return to active scanning" },
                new() { Action = "Bio Break Started", TargetType = "Room", TargetId = "room-xray201", PerformedBy = "Pradeep", PerformedByRole = "Radiologist", DetailsJson = "Doctor started a 5-minute break" },
                new() { Action = "Priority Changed", TargetType = "Token", TargetId = "2", PerformedBy = "Queue Control Staff", PerformedByRole = "Staff", DetailsJson = "Priority changed to P1" }
            };
            db.AuditLogs.AddRange(auditLogs);
            await db.SaveChangesAsync();
        }

        // 11. Sync PostgreSQL identity sequences to MAX(Id) so subsequent inserts never collide
        if (db.Database.IsNpgsql())
        {
            try
            {
                await db.Database.ExecuteSqlRawAsync(@"
                    SELECT setval(pg_get_serial_sequence('patients', 'Id'), COALESCE((SELECT MAX(""Id"") FROM patients), 1));
                    SELECT setval(pg_get_serial_sequence('users', 'Id'), COALESCE((SELECT MAX(""Id"") FROM users), 1));
                    SELECT setval(pg_get_serial_sequence('""WorkLogs""', 'Id'), COALESCE((SELECT MAX(""Id"") FROM ""WorkLogs""), 1));
                    SELECT setval(pg_get_serial_sequence('""AuditLogs""', 'Id'), COALESCE((SELECT MAX(""Id"") FROM ""AuditLogs""), 1));
                ");
            }
            catch { /* Ignore for in-memory provider */ }
        }
    }
}
