using System.Text.RegularExpressions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Database avatar storage. Images uploaded before it existed are still read from
/// {ContentRoot}/wwwroot/uploads/avatars. Only server-generated names ("{guid}.{png|jpg|webp}") are accepted,
/// which rules out path traversal.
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

    private readonly ApplicationDbContext _context;
    private readonly string _legacyDirectory;

    public AvatarStorage(ApplicationDbContext context, IHostEnvironment environment)
    {
        _context = context;
        _legacyDirectory = Path.Combine(environment.ContentRootPath, "wwwroot", "uploads", "avatars");
    }

    public string Add(byte[] content, string extension)
    {
        if (!ContentTypes.ContainsKey(extension))
        {
            throw new ArgumentException("Unsupported avatar extension.", nameof(extension));
        }

        var fileName = $"{Guid.NewGuid()}{extension.ToLowerInvariant()}";
        _context.StoredAvatars.Add(new StoredAvatar { FileName = fileName, Data = content });
        return IAvatarStorage.UrlPrefix + fileName;
    }

    public async Task<(byte[] Content, string ContentType)?> ReadAsync(string fileName, CancellationToken cancellationToken)
    {
        if (!SafeFileName().IsMatch(fileName))
        {
            return null;
        }

        var data = await _context.StoredAvatars
            .Where(a => a.FileName == fileName)
            .Select(a => a.Data)
            .FirstOrDefaultAsync(cancellationToken);

        if (data == null)
        {
            var path = Path.Combine(_legacyDirectory, fileName);
            if (!File.Exists(path))
            {
                return null;
            }
            data = await File.ReadAllBytesAsync(path, cancellationToken);
        }

        return (data, ContentTypes[Path.GetExtension(fileName)]);
    }

    public async Task RemoveAsync(string? avatarUrl, CancellationToken cancellationToken)
    {
        if (string.IsNullOrEmpty(avatarUrl))
        {
            return;
        }

        var fileName = avatarUrl.StartsWith(IAvatarStorage.UrlPrefix) ? avatarUrl[IAvatarStorage.UrlPrefix.Length..]
            : avatarUrl.StartsWith(LegacyUrlPrefix) ? avatarUrl[LegacyUrlPrefix.Length..]
            : null;

        if (fileName == null || !SafeFileName().IsMatch(fileName))
        {
            return;
        }

        var stored = await _context.StoredAvatars.FirstOrDefaultAsync(a => a.FileName == fileName, cancellationToken);
        if (stored != null)
        {
            _context.StoredAvatars.Remove(stored);
        }

        var path = Path.Combine(_legacyDirectory, fileName);
        if (File.Exists(path))
        {
            File.Delete(path);
        }
    }

    [GeneratedRegex(@"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\.(png|jpg|jpeg|webp)$", RegexOptions.IgnoreCase)]
    private static partial Regex SafeFileName();
}
