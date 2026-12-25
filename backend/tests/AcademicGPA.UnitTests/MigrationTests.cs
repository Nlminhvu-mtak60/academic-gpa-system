using AcademicGPA.Infrastructure.Persistence;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AcademicGPA.UnitTests;

public class MigrationTests
{
    [Fact]
    public void PostgresMigrations_ShouldMatchTheModel()
    {
        // Same switch as Program.cs; a mismatch makes Database.Migrate() throw and stops the API from starting
        AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
        using var context = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql("Host=unused")
            .Options);

        context.Database.HasPendingModelChanges().Should().BeFalse("every model change needs a migration");
    }
}
