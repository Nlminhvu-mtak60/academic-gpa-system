namespace AcademicGPA.Application.Common.Interfaces;

/// <summary>
/// Stores avatar images and maps them to the public URL served by the API (<see cref="UrlPrefix"/>{fileName}),
/// which goes through the same /api proxy as every other request (Vite, nginx, Vercel).
/// </summary>
public interface IAvatarStorage
{
    const string UrlPrefix = "/api/v1/avatars/";

    /// <summary>Saves the image under a new random name and returns its public URL.</summary>
    Task<string> SaveAsync(Stream content, string extension, CancellationToken cancellationToken);

    /// <summary>Opens a stored avatar by file name; null when the name is invalid or the file does not exist.</summary>
    (Stream Content, string ContentType)? Open(string fileName);

    /// <summary>Deletes the file behind an avatar URL (current or legacy format); ignores unknown URLs.</summary>
    void Delete(string? avatarUrl);
}
