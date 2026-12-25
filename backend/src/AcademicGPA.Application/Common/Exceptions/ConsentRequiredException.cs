namespace AcademicGPA.Application.Common.Exceptions;

/// <summary>
/// Thrown when an operation needs a data processing consent the user has not given (HTTP 403, errors.consent = [type]).
/// </summary>
public class ConsentRequiredException : Exception
{
    public ConsentRequiredException(string consentType)
        : base($"Consent '{consentType}' is required for this operation.")
    {
        ConsentType = consentType;
    }

    public string ConsentType { get; }
}
