using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.AiAdvisor;
using AcademicGPA.Application.Features.Auth.Commands.GoogleLogin;
using AcademicGPA.Application.Features.Auth.Commands.Login;
using AcademicGPA.Application.Features.Auth.Commands.ResetPassword;
using AcademicGPA.Application.Features.Privacy;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Enums;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Moq;
using Xunit;

namespace AcademicGPA.UnitTests;

/// <summary>
/// Regression tests for the authentication backdoors and privacy controls fixed in the security review.
/// </summary>
public class SecurityHardeningTests
{
    private readonly DbContextOptions<ApplicationDbContext> _options = new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
        .Options;

    private readonly PasswordHasher _hasher = new();

    private readonly PasswordResetTokenService _resetTokens = new(new ConfigurationBuilder()
        .AddInMemoryCollection(new Dictionary<string, string?> { ["Jwt:Secret"] = "unit-test-secret-that-is-long-enough-123" })
        .Build());

    private ApplicationDbContext CreateContext() => new(_options);

    private async Task<User> SeedUserAsync(ApplicationDbContext context, string password, bool isDeleted = false, bool isActive = true)
    {
        var user = new User
        {
            Email = "student@example.com",
            PasswordHash = _hasher.HashPassword(password),
            FirstName = "Test",
            LastName = "Student",
            IsDeleted = isDeleted,
            IsActive = isActive
        };
        context.Users.Add(user);
        await context.SaveChangesAsync();
        return user;
    }

    private LoginCommandHandler CreateLoginHandler(ApplicationDbContext context)
    {
        var jwt = new Mock<IJwtService>();
        jwt.Setup(j => j.GenerateAccessToken(It.IsAny<User>())).Returns("access");
        jwt.Setup(j => j.GenerateRefreshToken(It.IsAny<string>())).Returns(new RefreshToken { Token = "refresh", ExpiresAt = DateTime.UtcNow.AddDays(1) });
        return new LoginCommandHandler(context, _hasher, jwt.Object, Mock.Of<IAdminService>());
    }

    [Fact]
    public async Task Login_ShouldReject_FormerMasterPassword()
    {
        using var context = CreateContext();
        var user = await SeedUserAsync(context, "Real@Password1");
        var originalHash = user.PasswordHash;

        var act = () => CreateLoginHandler(context).Handle(new LoginCommand(user.Email, "Admin@123456", "127.0.0.1"), CancellationToken.None);

        await act.Should().ThrowAsync<ValidationException>();
        (await context.Users.SingleAsync()).PasswordHash.Should().Be(originalHash, "a failed login must never rewrite the stored hash");
    }

    [Fact]
    public async Task Login_ShouldNotRestore_DeletedAccount()
    {
        using var context = CreateContext();
        await SeedUserAsync(context, "Admin@123456", isDeleted: true);

        var act = () => CreateLoginHandler(context).Handle(new LoginCommand("student@example.com", "Admin@123456", "127.0.0.1"), CancellationToken.None);

        await act.Should().ThrowAsync<ValidationException>();
        (await context.Users.IgnoreQueryFilters().SingleAsync()).IsDeleted.Should().BeTrue();
    }

    [Fact]
    public async Task Login_ShouldSucceed_WithCorrectPassword()
    {
        using var context = CreateContext();
        await SeedUserAsync(context, "Real@Password1");

        var result = await CreateLoginHandler(context).Handle(new LoginCommand("student@example.com", "Real@Password1", "127.0.0.1"), CancellationToken.None);

        result.AccessToken.Should().Be("access");
    }

    [Fact]
    public async Task ResetPassword_ShouldReject_ArbitraryToken()
    {
        using var context = CreateContext();
        await SeedUserAsync(context, "Real@Password1");
        var handler = new ResetPasswordCommandHandler(context, _hasher, _resetTokens, Mock.Of<IAdminService>());

        var act = () => handler.Handle(new ResetPasswordCommand("student@example.com", "any-guessable-token-value", "New@Password1"), CancellationToken.None);

        await act.Should().ThrowAsync<ValidationException>();
    }

    [Fact]
    public async Task ResetPassword_ShouldAcceptValidToken_OnlyOnce()
    {
        using var context = CreateContext();
        var user = await SeedUserAsync(context, "Real@Password1");
        var token = _resetTokens.CreateToken(user);
        var handler = new ResetPasswordCommandHandler(context, _hasher, _resetTokens, Mock.Of<IAdminService>());

        await handler.Handle(new ResetPasswordCommand(user.Email, token, "New@Password1"), CancellationToken.None);
        var reuse = () => handler.Handle(new ResetPasswordCommand(user.Email, token, "Other@Password1"), CancellationToken.None);

        _hasher.VerifyPassword("New@Password1", (await context.Users.SingleAsync()).PasswordHash).Should().BeTrue();
        await reuse.Should().ThrowAsync<ValidationException>("the token is bound to the previous password hash");
    }

    [Fact]
    public void ResetToken_ShouldNotValidate_ForAnotherUser()
    {
        var alice = new User { Email = "a@example.com", PasswordHash = "hash-a" };
        var bob = new User { Email = "b@example.com", PasswordHash = "hash-b" };

        _resetTokens.ValidateToken(bob, _resetTokens.CreateToken(alice)).Should().BeFalse();
    }

    [Fact]
    public async Task GoogleLogin_ShouldNotGrantAdmin_FromEmailAddress()
    {
        using var context = CreateContext();
        var google = new Mock<IGoogleAuthService>();
        google.Setup(g => g.VerifyTokenAsync("token")).ReturnsAsync(new GoogleUserInfo("sub-1", "superadmin@gmail.com", "Eve", "Attacker"));
        var jwt = new Mock<IJwtService>();
        jwt.Setup(j => j.GenerateRefreshToken(It.IsAny<string>())).Returns(new RefreshToken { Token = "r" });
        var handler = new GoogleLoginCommandHandler(context, google.Object, jwt.Object, _hasher, Mock.Of<IAdminService>());

        var result = await handler.Handle(new GoogleLoginCommand("token", "127.0.0.1"), CancellationToken.None);

        result.User.Role.Should().Be(UserRole.Student.ToString());
    }

    [Fact]
    public async Task GoogleAuthService_ShouldReject_FormerMockTokens()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Google:ClientId"] = "client-id" })
            .Build();
        var handler = new StubHttpHandler();
        var service = new GoogleAuthService(new System.Net.Http.HttpClient(handler), Mock.Of<Microsoft.Extensions.Logging.ILogger<GoogleAuthService>>(), config);

        var result = await service.VerifyTokenAsync("mock-google-oauth-id-token-custom:victim@example.com:A:B");

        result.Should().BeNull();
    }

    [Fact]
    public async Task Consent_ShouldFollowLatestDecision_AndCurrentVersion()
    {
        using var context = CreateContext();
        var userId = Guid.NewGuid();
        var consents = new ConsentService(context);

        (await consents.HasConsentAsync(userId, ConsentTypes.AiProcessing, CancellationToken.None)).Should().BeFalse();

        await consents.RecordAsync(userId, ConsentTypes.AiProcessing, true, "127.0.0.1", CancellationToken.None);
        (await consents.HasConsentAsync(userId, ConsentTypes.AiProcessing, CancellationToken.None)).Should().BeTrue();

        await Task.Delay(5);
        await consents.RecordAsync(userId, ConsentTypes.AiProcessing, false, "127.0.0.1", CancellationToken.None);
        (await consents.HasConsentAsync(userId, ConsentTypes.AiProcessing, CancellationToken.None)).Should().BeFalse();
    }

    [Fact]
    public async Task Consent_ShouldBeRequired_ForOutdatedPolicyVersion()
    {
        using var context = CreateContext();
        var userId = Guid.NewGuid();
        context.UserActivityLogs.Add(new UserActivityLog { UserId = userId, Activity = "Consent granted: privacy-policy v0.9", IpAddress = "x" });
        await context.SaveChangesAsync();

        var act = () => new ConsentService(context).EnsureConsentAsync(userId, ConsentTypes.PrivacyPolicy, CancellationToken.None);

        await act.Should().ThrowAsync<ConsentRequiredException>();
    }

    [Fact]
    public async Task AiAdvisor_ShouldRequireAiConsent_BeforeCallingGemini()
    {
        using var context = CreateContext();
        var user = await SeedUserAsync(context, "Real@Password1");
        var conversation = new Conversation { UserId = user.Id, Title = "t" };
        context.Conversations.Add(conversation);
        await context.SaveChangesAsync();

        var currentUser = new Mock<ICurrentUserService>();
        currentUser.Setup(c => c.UserId).Returns(user.Id.ToString());
        var aiClient = new Mock<IAiAdvisorServiceClient>(MockBehavior.Strict);
        var handler = new SendMessageCommandHandler(context, currentUser.Object, aiClient.Object, new GpaCalculator(), new ConsentService(context));

        var act = () => handler.Handle(new SendMessageCommand(conversation.Id, "Hello"), CancellationToken.None);

        await act.Should().ThrowAsync<ConsentRequiredException>();
    }

    private sealed class StubHttpHandler : System.Net.Http.HttpMessageHandler
    {
        protected override Task<System.Net.Http.HttpResponseMessage> SendAsync(System.Net.Http.HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new System.Net.Http.HttpResponseMessage(System.Net.HttpStatusCode.BadRequest));
    }
}
