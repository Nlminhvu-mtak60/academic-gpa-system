namespace AcademicGPA.Application.Common.Interfaces;

/// <summary>
/// Stores avatar images and maps them to the public URL served by the API (<see cref="UrlPrefix"/>{fileName}),
/// which goes through the same /api proxy as every other request (Vite, nginx, Vercel).
/// Add and remove are staged on the shared database context: they take effect with the caller's SaveChangesAsync,
/// together with the change to User.AvatarUrl.
/// </summary>
public interface IAvatarStorage
{
    const string UrlPrefix = "/api/v1/avatars/";

    /// <summary>Stages the image under a new random name and returns its public URL.</summary>
    string Add(byte[] content, string extension);

    /// <summary>Reads a stored avatar by file name; null when the name is invalid or the image does not exist.</summary>
    Task<(byte[] Content, string ContentType)?> ReadAsync(string fileName, CancellationToken cancellationToken);

    /// <summary>Stages removal of the image behind an avatar URL (current or legacy format); ignores unknown URLs.</summary>
    Task RemoveAsync(string? avatarUrl, CancellationToken cancellationToken);
}
