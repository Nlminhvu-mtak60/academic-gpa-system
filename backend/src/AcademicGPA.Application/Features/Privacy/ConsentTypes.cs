namespace AcademicGPA.Application.Features.Privacy;

/// <summary>
/// Consent purposes required by the Law on Personal Data Protection (Law 91/2025/QH15).
/// Bump a version whenever the matching policy text changes so that users are asked again.
/// </summary>
public static class ConsentTypes
{
    /// <summary>Processing of account and academic data to provide the service (required to use the app).</summary>
    public const string PrivacyPolicy = "privacy-policy";

    /// <summary>Sending academic data, chat messages and transcript files to Google Gemini (cross-border transfer).</summary>
    public const string AiProcessing = "ai-processing";

    public static readonly IReadOnlyDictionary<string, string> CurrentVersions = new Dictionary<string, string>
    {
        [PrivacyPolicy] = "1.0",
        [AiProcessing] = "1.0"
    };

    public static bool IsKnown(string type) => CurrentVersions.ContainsKey(type);
}
