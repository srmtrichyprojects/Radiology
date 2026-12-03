namespace Radiology.Domain.Enums;

public enum UserRole
{
    Admin,
    HOD,
    Receptionist,
    Radiologist,
    Nurse,
    Technician,
    PGStudent,
    UGStudent,
    Intern
}

public enum PriorityLevel
{
    P1, // Emergency
    P2, // Urgent
    P3, // Routine
    P4  // Scheduled / Low
}

public enum TokenStatus
{
    Pending,
    Waiting,
    Called,
    Active,
    Completed,
    NoShow,
    Scheduled
}

public enum RoomStatus
{
    Available,
    Occupied,
    Maintenance,
    Locked
}

public enum MachineStatus
{
    Active,
    Locked,
    Maintenance
}

public enum DiscussionStatus
{
    Pending,
    Accepted,
    Reassigned,
    InConsultation,
    Completed,
    Rejected
}
