namespace Radiology.Domain.Entities;

public class Modality
{
    public string Id { get; set; } = string.Empty; // e.g. ultrasound, ct, mri, xray, mammogram, doppler
    public string Name { get; set; } = string.Empty;
    public string? Color { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public ICollection<ScanProtocol> Protocols { get; set; } = new List<ScanProtocol>();
}

public class ScanProtocol
{
    public string Id { get; set; } = string.Empty; // e.g. usg-abd, ct-brain
    public string Name { get; set; } = string.Empty;
    public int Duration { get; set; } // in minutes
    public string ModalityId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public Modality Modality { get; set; } = null!;
}
