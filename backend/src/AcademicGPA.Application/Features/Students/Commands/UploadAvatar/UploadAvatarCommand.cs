using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Interfaces;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Students.Commands.UploadAvatar;

public record UploadAvatarCommand(
    Stream FileStream,
    string FileName,
    string ContentType,
    long FileLength
) : IRequest<string>;

public class UploadAvatarCommandHandler : IRequestHandler<UploadAvatarCommand, string>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAvatarStorage _avatarStorage;

    public UploadAvatarCommandHandler(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IAvatarStorage avatarStorage)
    {
        _context = context;
        _currentUserService = currentUserService;
        _avatarStorage = avatarStorage;
    }

    public async Task<string> Handle(UploadAvatarCommand request, CancellationToken cancellationToken)
    {
        // 1. Get Current User ID
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        // 2. Validate File Length (Max 2MB = 2097152 bytes)
        if (request.FileLength > 2097152)
        {
            throw new AcademicGPA.Application.Common.Exceptions.ValidationException("File", "File size cannot exceed 2MB.");
        }

        // 3. Trust the file signature, not the client-supplied name or content type; the server picks the extension
        var content = new MemoryStream();
        await request.FileStream.CopyToAsync(content, cancellationToken);
        var fileExtension = DetectImageExtension(content.GetBuffer().AsSpan(0, (int)content.Length))
            ?? throw new AcademicGPA.Application.Common.Exceptions.ValidationException("File", "Only PNG, JPEG and WebP images are allowed.");
        content.Position = 0;

        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);

        if (user == null)
        {
            throw new NotFoundException("User", userId);
        }

        // 4. Store the new image, then remove the previous one
        var previousAvatarUrl = user.AvatarUrl;
        var avatarUrl = await _avatarStorage.SaveAsync(content, fileExtension, cancellationToken);
        user.AvatarUrl = avatarUrl;
        user.UpdatedAt = DateTime.UtcNow;

        _context.Users.Update(user);
        await _context.SaveChangesAsync(cancellationToken);
        _avatarStorage.Delete(previousAvatarUrl);

        return avatarUrl;
    }

    private static string? DetectImageExtension(ReadOnlySpan<byte> header)
    {
        if (header.Length >= 8 && header[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
            return ".png";
        if (header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return ".jpg";
        if (header.Length >= 12 && header[..4].SequenceEqual("RIFF"u8) && header[8..12].SequenceEqual("WEBP"u8))
            return ".webp";
        return null;
    }
}
