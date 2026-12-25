using System.Net.Http.Json;
using System.Text.Json.Serialization;
using AcademicGPA.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace AcademicGPA.Infrastructure.Services;

public class GoogleAuthService : IGoogleAuthService
{
    private static readonly string[] ValidIssuers = { "accounts.google.com", "https://accounts.google.com" };

    private readonly HttpClient _httpClient;
    private readonly ILogger<GoogleAuthService> _logger;
    private readonly IConfiguration _configuration;

    public GoogleAuthService(HttpClient httpClient, ILogger<GoogleAuthService> logger, IConfiguration configuration)
    {
        _httpClient = httpClient;
        _logger = logger;
        _configuration = configuration;
    }

    public async Task<GoogleUserInfo?> VerifyTokenAsync(string idToken)
    {
        var clientId = _configuration["Google:ClientId"]?.Trim();
        if (string.IsNullOrEmpty(clientId))
        {
            // Fail closed: without a client id the token audience cannot be checked
            _logger.LogError("Google:ClientId is not configured; Google sign-in is disabled.");
            return null;
        }

        try
        {
            // Google validates the signature and expiry of the ID token
            var url = $"https://oauth2.googleapis.com/tokeninfo?id_token={Uri.EscapeDataString(idToken)}";
            var response = await _httpClient.GetAsync(url);

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("Google ID token verification failed with status {StatusCode}.", response.StatusCode);
                return null;
            }

            var payload = await response.Content.ReadFromJsonAsync<GoogleTokenInfoPayload>();
            if (payload == null)
            {
                return null;
            }

            if (!string.Equals(payload.Aud, clientId, StringComparison.Ordinal))
            {
                _logger.LogWarning("Google ID token rejected: audience does not match the configured client id.");
                return null;
            }

            if (!ValidIssuers.Contains(payload.Iss))
            {
                _logger.LogWarning("Google ID token rejected: unexpected issuer.");
                return null;
            }

            if (!string.Equals(payload.EmailVerified, "true", StringComparison.OrdinalIgnoreCase))
            {
                _logger.LogWarning("Google ID token rejected: email address is not verified by Google.");
                return null;
            }

            var firstName = payload.GivenName;
            var lastName = payload.FamilyName;

            if (string.IsNullOrWhiteSpace(firstName) && !string.IsNullOrWhiteSpace(payload.Name))
            {
                var parts = payload.Name.Trim().Split(' ');
                if (parts.Length > 1)
                {
                    firstName = string.Join(" ", parts.Take(parts.Length - 1));
                    lastName = parts.Last();
                }
                else
                {
                    firstName = payload.Name;
                    lastName = "User";
                }
            }

            return new GoogleUserInfo(
                GoogleId: payload.Sub ?? string.Empty,
                Email: payload.Email ?? string.Empty,
                FirstName: string.IsNullOrWhiteSpace(firstName) ? "Google" : firstName,
                LastName: string.IsNullOrWhiteSpace(lastName) ? "User" : lastName
            );
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Exception occurred during Google token verification");
            return null;
        }
    }

    private class GoogleTokenInfoPayload
    {
        [JsonPropertyName("sub")]
        public string Sub { get; set; } = string.Empty;

        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;

        [JsonPropertyName("email_verified")]
        public string? EmailVerified { get; set; }

        [JsonPropertyName("aud")]
        public string Aud { get; set; } = string.Empty;

        [JsonPropertyName("iss")]
        public string Iss { get; set; } = string.Empty;

        [JsonPropertyName("name")]
        public string? Name { get; set; }

        [JsonPropertyName("given_name")]
        public string? GivenName { get; set; }

        [JsonPropertyName("family_name")]
        public string? FamilyName { get; set; }
    }
}
