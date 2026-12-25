namespace AcademicGPA.Application.Common;

/// <summary>
/// Activity names written to the user activity log (system log required by the cybersecurity regulations,
/// and proof of consent under the personal data protection law).
/// </summary>
public static class AuditActivities
{
    public const string Register = "Register";
    public const string Login = "Login";
    public const string LoginGoogle = "Login (Google)";
    public const string LoginFailed = "Login failed";
    public const string Logout = "Logout";
    public const string PasswordChanged = "Password changed";
    public const string PasswordResetRequested = "Password reset requested";
    public const string PasswordReset = "Password reset";
    public const string PersonalDataExported = "Personal data exported";
    public const string AcademicHistoryDeleted = "Academic history deleted";
    public const string AccountDeleted = "Account deleted";

    /// <summary>Prefix of consent records: "Consent granted: {type} v{version}" / "Consent withdrawn: {type}".</summary>
    public const string ConsentGrantedPrefix = "Consent granted: ";
    public const string ConsentWithdrawnPrefix = "Consent withdrawn: ";
}
