namespace AcademicGPA.API;

/// <summary>
/// Names of the rate limiting policies registered in Program.cs.
/// </summary>
public static class RateLimitPolicies
{
    /// <summary>Login, registration, password reset and token refresh (per client IP).</summary>
    public const string Auth = "auth";

    /// <summary>Requests that send data to the external AI provider (per user).</summary>
    public const string AiProcessing = "ai-processing";
}
