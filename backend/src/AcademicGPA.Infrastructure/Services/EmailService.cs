using System.Net;
using System.Net.Mail;
using AcademicGPA.Application.Common.Interfaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Sends mail through SMTP (Smtp:Host, Smtp:Port, Smtp:Username, Smtp:Password, Smtp:From).
/// Without SMTP settings, Development logs the message so links can be used locally; other environments
/// never log message bodies because they contain one-time tokens.
/// </summary>
public class EmailService : IEmailService
{
    private readonly ILogger<EmailService> _logger;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;

    public EmailService(ILogger<EmailService> logger, IConfiguration configuration, IHostEnvironment environment)
    {
        _logger = logger;
        _configuration = configuration;
        _environment = environment;
    }

    private string FrontendBaseUrl => (_configuration["App:FrontendBaseUrl"] ?? "http://localhost:5173").TrimEnd('/');

    public async Task SendEmailAsync(string to, string subject, string body)
    {
        var host = _configuration["Smtp:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            if (_environment.IsDevelopment())
            {
                _logger.LogInformation("SMTP not configured (Development). Email to {To}. Subject: {Subject}. Body: {Body}", to, subject, body);
            }
            else
            {
                _logger.LogWarning("SMTP is not configured; email with subject {Subject} was not sent.", subject);
            }
            return;
        }

        using var client = new SmtpClient(host, int.TryParse(_configuration["Smtp:Port"], out var port) ? port : 587)
        {
            EnableSsl = !string.Equals(_configuration["Smtp:EnableSsl"], "false", StringComparison.OrdinalIgnoreCase),
            Credentials = new NetworkCredential(_configuration["Smtp:Username"], _configuration["Smtp:Password"])
        };

        using var message = new MailMessage(_configuration["Smtp:From"] ?? _configuration["Smtp:Username"]!, to, subject, body);
        await client.SendMailAsync(message);
        _logger.LogInformation("Email with subject {Subject} sent.", subject);
    }

    public Task SendVerificationEmailAsync(string to, string token)
    {
        var verificationLink = $"{FrontendBaseUrl}/verify-email?token={Uri.EscapeDataString(token)}";
        var body = $"Please verify your account by clicking the following link: {verificationLink}";
        return SendEmailAsync(to, "Verify your Academic GPA Account", body);
    }

    public Task SendPasswordResetEmailAsync(string to, string token)
    {
        var resetLink = $"{FrontendBaseUrl}/reset-password?email={Uri.EscapeDataString(to)}&token={Uri.EscapeDataString(token)}";
        var body =
            "Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu cho tài khoản Target GPA.\n" +
            $"Mở liên kết sau trong vòng 30 phút để đặt mật khẩu mới: {resetLink}\n\n" +
            "Nếu không phải bạn yêu cầu, hãy bỏ qua email này; mật khẩu của bạn không thay đổi.";
        return SendEmailAsync(to, "Đặt lại mật khẩu Target GPA", body);
    }
}
