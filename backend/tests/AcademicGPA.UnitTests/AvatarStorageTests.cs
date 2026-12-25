using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Students.Commands.UploadAvatar;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Hosting;
using Moq;
using Xunit;

namespace AcademicGPA.UnitTests;

public class AvatarStorageTests
{
    private static readonly byte[] Png = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1 };
    private static readonly byte[] Jpg = { 0xFF, 0xD8, 0xFF, 2 };

    private readonly ApplicationDbContext _context = new(new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private readonly AvatarStorage _storage;
    private readonly User _user = new() { Email = "a@example.com" };

    public AvatarStorageTests()
    {
        var environment = new Mock<IHostEnvironment>();
        environment.Setup(e => e.ContentRootPath).Returns(Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString()));
        _storage = new AvatarStorage(_context, environment.Object);
        _context.Users.Add(_user);
        _context.SaveChanges();
    }

    [Fact]
    public async Task Upload_ShouldStoreImageInDatabase_AndReplaceThePreviousOne()
    {
        var first = FileName(await UploadAsync(Png));
        var stored = await _storage.ReadAsync(first, default);
        stored!.Value.Content.Should().Equal(Png);
        stored.Value.ContentType.Should().Be("image/png");

        var second = FileName(await UploadAsync(Jpg));

        (await _storage.ReadAsync(first, default)).Should().BeNull();
        (await _storage.ReadAsync(second, default))!.Value.ContentType.Should().Be("image/jpeg");
        _context.StoredAvatars.Count().Should().Be(1);
        _user.AvatarUrl.Should().EndWith(second);
    }

    [Fact]
    public async Task Upload_ShouldRejectNonImages()
    {
        var act = () => UploadAsync("<svg onload=alert(1)>"u8.ToArray());

        await act.Should().ThrowAsync<ValidationException>();
        _context.StoredAvatars.Should().BeEmpty();
    }

    [Theory]
    [InlineData("../appsettings.json")]
    [InlineData("missing.png")]
    [InlineData("3de51239-5c4a-4a2d-97a9-eef1331d1465.png")]
    public async Task Read_ShouldReturnNull_ForUnsafeOrUnknownNames(string name)
    {
        (await _storage.ReadAsync(name, default)).Should().BeNull();
    }

    private Task<string> UploadAsync(byte[] bytes)
    {
        var currentUser = new Mock<ICurrentUserService>();
        currentUser.Setup(c => c.UserId).Returns(_user.Id.ToString());
        return new UploadAvatarCommandHandler(_context, currentUser.Object, _storage)
            .Handle(new UploadAvatarCommand(new MemoryStream(bytes), "x.png", "image/png", bytes.Length), default);
    }

    private static string FileName(string url) => url[IAvatarStorage.UrlPrefix.Length..];
}
