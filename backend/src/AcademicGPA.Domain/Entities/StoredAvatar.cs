namespace AcademicGPA.Domain.Entities;

/// <summary>
/// Avatar image bytes, kept in the database because the hosting disk is wiped on every restart.
/// </summary>
public class StoredAvatar
{
    /// <summary>
    /// Server-generated name ("{guid}.{png|jpg|webp}"), also the last segment of the public URL.
    /// </summary>
    public string FileName { get; set; } = string.Empty;

    public byte[] Data { get; set; } = Array.Empty<byte>();

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
