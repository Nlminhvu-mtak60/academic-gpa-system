using System;
using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AcademicGPA.Infrastructure.Migrations
{
    /// <summary>
    /// Adds the first-login tour flag. Existing accounts are marked as done so only new sign-ups see the tour.
    /// </summary>
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20261029100000_UserOnboardingCompletedAt")]
    public partial class UserOnboardingCompletedAt : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "OnboardingCompletedAt",
                table: "Users",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.Sql("UPDATE \"Users\" SET \"OnboardingCompletedAt\" = CURRENT_TIMESTAMP;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "OnboardingCompletedAt", table: "Users");
        }
    }
}
