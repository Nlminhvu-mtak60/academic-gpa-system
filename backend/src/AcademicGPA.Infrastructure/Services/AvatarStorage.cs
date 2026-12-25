using System.Text.RegularExpressions;
using AcademicGPA.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Local-disk avatar storage. Directory: Storage:AvatarDirectory, or {ContentRoot}/wwwroot/uploads/avatars.
/// Only server-generated names ("{guid}.{png|jpg|webp}") are accepted, which rules out path traversal.
/// </summary>
public partial class AvatarStorage : IAvatarStorage
{
    private const string LegacyUrlPrefix = "/uploads/avatars/";

    private static readonly Dictionary<string, string> ContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp"
    };

    private readonly string _directory;

    public AvatarStorage(IConfiguration configuration, IHostEnvironment environment)
    {
        var configured = configuration["Storage:AvatarDirectory"];
        _directory = string.IsNullOrWhiteSpace(configured)
            ? Path.Combine(environment.ContentRootPath, "wwwroot", "uploads", "avatars")
            : Path.GetFullPath(configured);
    }

    public async Task<string> SaveAsync(Stream content, string extension, CancellationToken cancellationToken)
    {
        if (!ContentTypes.ContainsKey(extension))
        {
            throw new ArgumentException("Unsupported avatar extension.", nameof(extension));
        }

        Directory.CreateDirectory(_directory);
        var fileName = $"{Guid.NewGuid()}{extension.ToLowerInvariant()}";
        await using (var file = new FileStream(Path.Combine(_directory, fileName), FileMode.CreateNew))
        {
            await content.CopyToAsync(file, cancellationToken);
        }
        return IAvatarStorage.UrlPrefix + fileName;
    }

    public (Stream Content, string ContentType)? Open(string fileName)
    {
        if (!SafeFileName().IsMatch(fileName))
        {
            return null;
        }

        var path = Path.Combine(_directory, fileName);
        if (!File.Exists(path))
        {
            return null;
        }

        return (File.OpenRead(path), ContentTypes[Path.GetExtension(fileName)]);
    }

    public void Delete(string? avatarUrl)
    {
        if (string.IsNullOrEmpty(avatarUrl))
        {
            return;
        }

        var fileName = avatarUrl.StartsWith(IAvatarStorage.UrlPrefix) ? avatarUrl[IAvatarStorage.UrlPrefix.Length..]
            : avatarUrl.StartsWith(LegacyUrlPrefix) ? avatarUrl[LegacyUrlPrefix.Length..]
            : null;

        if (fileName != null && SafeFileName().IsMatch(fileName))
        {
            var path = Path.Combine(_directory, fileName);
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
    }

    [GeneratedRegex(@"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(png|jpg|jpeg|webp)$", RegexOptions.IgnoreCase)]
    private static partial Regex SafeFileName();
}
