using System;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Settings.Commands;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Enums;
using AcademicGPA.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace AcademicGPA.UnitTests;

public class OnboardingTests
{
    [Fact]
    public async Task CompleteOnboarding_ShouldStampOnce_AndKeepTheFirstTime()
    {
        using var context = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options);
        var user = new User { Email = "new@x.com", PasswordHash = "h", FirstName = "N", LastName = "U", Role = UserRole.Student, IsActive = true };
        context.Users.Add(user);
        await context.SaveChangesAsync();

        var currentUser = new Mock<ICurrentUserService>();
        currentUser.Setup(c => c.UserId).Returns(user.Id.ToString());
        var handler = new CompleteOnboardingCommandHandler(context, currentUser.Object);

        user.OnboardingCompletedAt.Should().BeNull("a new account has not seen the tour");

        await handler.Handle(new CompleteOnboardingCommand(), CancellationToken.None);
        var first = user.OnboardingCompletedAt;
        first.Should().NotBeNull();

        await handler.Handle(new CompleteOnboardingCommand(), CancellationToken.None);
        user.OnboardingCompletedAt.Should().Be(first);
    }
}
