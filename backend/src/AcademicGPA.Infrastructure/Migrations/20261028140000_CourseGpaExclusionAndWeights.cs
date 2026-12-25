using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AcademicGPA.Infrastructure.Migrations
{
    /// <summary>
    /// Adds per-course GPA exclusion and component score weights (default 10/30/60).
    /// </summary>
    [DbContext(typeof(ApplicationDbContext))]
    [Migration("20261028140000_CourseGpaExclusionAndWeights")]
    public partial class CourseGpaExclusionAndWeights : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ExcludeFromGpa",
                table: "Courses",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "AttendanceWeight",
                table: "Courses",
                type: "integer",
                nullable: false,
                defaultValue: 10);

            migrationBuilder.AddColumn<int>(
                name: "ContinuousWeight",
                table: "Courses",
                type: "integer",
                nullable: false,
                defaultValue: 30);

            migrationBuilder.AddColumn<int>(
                name: "FinalWeight",
                table: "Courses",
                type: "integer",
                nullable: false,
                defaultValue: 60);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "ExcludeFromGpa", table: "Courses");
            migrationBuilder.DropColumn(name: "AttendanceWeight", table: "Courses");
            migrationBuilder.DropColumn(name: "ContinuousWeight", table: "Courses");
            migrationBuilder.DropColumn(name: "FinalWeight", table: "Courses");
        }
    }
}
