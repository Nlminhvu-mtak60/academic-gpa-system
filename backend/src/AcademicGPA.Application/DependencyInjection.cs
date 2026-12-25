using System.Reflection;
using AcademicGPA.Application.Common.Behaviors;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Privacy;
using FluentValidation;
using MediatR;
using Microsoft.Extensions.DependencyInjection;

namespace AcademicGPA.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        var assembly = Assembly.GetExecutingAssembly();

        // Register MediatR
        services.AddMediatR(cfg =>
        {
            cfg.RegisterServicesFromAssembly(assembly);
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(LoggingBehavior<,>));
            cfg.AddBehavior(typeof(IPipelineBehavior<,>), typeof(ValidationBehavior<,>));
        });

        // Register FluentValidation
        services.AddValidatorsFromAssembly(assembly);

        services.AddScoped<IConsentService, ConsentService>();

        return services;
    }
}
