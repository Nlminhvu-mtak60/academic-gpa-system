using AcademicGPA.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace AcademicGPA.Infrastructure.Persistence.Configurations;

/// <summary>
/// EF Core configuration for the StoredAvatar entity.
/// </summary>
public class StoredAvatarConfiguration : IEntityTypeConfiguration<StoredAvatar>
{
    public void Configure(EntityTypeBuilder<StoredAvatar> builder)
    {
        builder.ToTable("StoredAvatars");
        builder.HasKey(a => a.FileName);
        builder.Property(a => a.FileName).HasMaxLength(50);
        builder.Property(a => a.Data).IsRequired();
    }
}
