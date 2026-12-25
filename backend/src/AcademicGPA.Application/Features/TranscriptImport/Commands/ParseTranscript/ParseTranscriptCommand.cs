using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Privacy;
using AcademicGPA.Application.Features.TranscriptImport.DTOs;
using AcademicGPA.Application.Features.TranscriptImport.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace AcademicGPA.Application.Features.TranscriptImport.Commands.ParseTranscript;

public record ParseTranscriptCommand(
    Guid SemesterId,
    Stream InputStream,
    string SourceType,
    string? FileName
) : IRequest<TranscriptImportResult>;

public class ParseTranscriptCommandHandler : IRequestHandler<ParseTranscriptCommand, TranscriptImportResult>
{
    private readonly IServiceProvider _serviceProvider;
    private readonly IUniversityDetector _universityDetector;
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IConsentService _consentService;

    public ParseTranscriptCommandHandler(
        IServiceProvider serviceProvider,
        IUniversityDetector universityDetector,
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IConsentService consentService)
    {
        _serviceProvider = serviceProvider;
        _universityDetector = universityDetector;
        _context = context;
        _currentUserService = currentUserService;
        _consentService = consentService;
    }

    public async Task<TranscriptImportResult> Handle(ParseTranscriptCommand request, CancellationToken cancellationToken)
    {
        if (!Guid.TryParse(_currentUserService.UserId, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        // The target semester must belong to the caller
        var ownsSemester = await _context.Semesters.AnyAsync(
            s => s.Id == request.SemesterId && !s.IsDeleted && s.AcademicYear.StudentProfile.UserId == userId,
            cancellationToken);
        if (!ownsSemester)
        {
            throw new NotFoundException("Semester", request.SemesterId);
        }

        var sourceType = request.SourceType.ToLowerInvariant();

        // PDF and image transcripts are sent to Google Gemini (processing outside Vietnam): explicit consent required
        if (sourceType is "pdf" or "imageocr")
        {
            await _consentService.EnsureConsentAsync(userId, ConsentTypes.AiProcessing, cancellationToken);
        }

        // Resolve importer based on source type
        ITranscriptImporter importer = sourceType switch
        {
            "excel" => _serviceProvider.GetRequiredKeyedService<ITranscriptImporter>("Excel"),
            "pdf" => _serviceProvider.GetRequiredKeyedService<ITranscriptImporter>("Pdf"),
            "imageocr" => _serviceProvider.GetRequiredKeyedService<ITranscriptImporter>("ImageOcr"),
            "text" => _serviceProvider.GetRequiredKeyedService<ITranscriptImporter>("Text"),
            _ => throw new ValidationException("sourceType", $"Unsupported source type: {request.SourceType}")
        };

        var result = await importer.ImportAsync(request.InputStream, request.FileName, cancellationToken);

        // Map raw university name to known constant if possible
        if (!string.IsNullOrWhiteSpace(result.DetectedUniversity) && result.DetectedUniversity != "Unknown")
        {
            var mappedUni = _universityDetector.DetectUniversity(result.DetectedUniversity);
            if (mappedUni != "Generic")
            {
                result = result with { DetectedUniversity = mappedUni };
            }
        }

        // This is just a preview. It does NOT save to the database.
        return result;
    }
}
