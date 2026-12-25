using System;

namespace AcademicGPA.Application.Common.Exceptions;

/// <summary>
/// Exception thrown when a downstream dependency (e.g. the AI service) is unreachable, resulting in a 503 Service Unavailable response.
/// </summary>
public class ServiceUnavailableException : Exception
{
    public ServiceUnavailableException(string message, Exception? innerException = null)
        : base(message, innerException)
    {
    }
}
