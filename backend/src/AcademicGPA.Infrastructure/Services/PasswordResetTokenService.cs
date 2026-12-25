using System.Security.Cryptography;
using System.Text;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Entities;
using Microsoft.Extensions.Configuration;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Stateless reset tokens: "{userId}.{expiryUnix}.{signature}" signed with HMAC-SHA256 over the user id,
/// expiry and a fingerprint of the current password hash (single use without a database table).
/// </summary>
public class PasswordResetTokenService : IPasswordResetTokenService
{
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(30);
    private readonly byte[] _key;

    public PasswordResetTokenService(IConfiguration configuration)
    {
        var secret = configuration["Jwt:Secret"] ?? "SuperSecretKeyEnsure32CharactersLong!";
        // Derive a purpose-specific key so reset tokens can never be confused with JWT signatures
        _key = SHA256.HashData(Encoding.UTF8.GetBytes("password-reset:" + secret));
    }

    public string CreateToken(User user)
    {
        var expiry = DateTimeOffset.UtcNow.Add(Lifetime).ToUnixTimeSeconds();
        var payload = $"{user.Id:N}.{expiry}";
        return $"{payload}.{Sign(payload, user.PasswordHash)}";
    }

    public bool ValidateToken(User user, string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        var parts = token.Split('.');
        if (parts.Length != 3 || !Guid.TryParseExact(parts[0], "N", out var userId) || userId != user.Id
            || !long.TryParse(parts[1], out var expiry))
        {
            return false;
        }

        if (DateTimeOffset.UtcNow.ToUnixTimeSeconds() > expiry)
        {
            return false;
        }

        var expected = Encoding.ASCII.GetBytes(Sign($"{parts[0]}.{parts[1]}", user.PasswordHash));
        var actual = Encoding.ASCII.GetBytes(parts[2]);
        return CryptographicOperations.FixedTimeEquals(expected, actual);
    }

    private string Sign(string payload, string passwordHash)
    {
        using var hmac = new HMACSHA256(_key);
        var signature = hmac.ComputeHash(Encoding.UTF8.GetBytes($"{payload}.{passwordHash}"));
        return Convert.ToBase64String(signature).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }
}
