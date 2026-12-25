using AcademicGPA.Domain.Entities;

namespace AcademicGPA.Application.Common.Interfaces;

/// <summary>
/// Issues and validates signed, short-lived password reset tokens.
/// A token is bound to the user's current password hash, so it stops working once the password changes.
/// </summary>
public interface IPasswordResetTokenService
{
    string CreateToken(User user);

    bool ValidateToken(User user, string token);
}
