using System.Diagnostics;
using System.Text.Json;
using CrDigital.Api;
using CrDigital.Infrastructure;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
if (builder.Configuration["urls"] is null && builder.Configuration["HTTP_PORTS"] is null)
    builder.WebHost.UseUrls("http://localhost:5080");

builder.Logging.ClearProviders();
builder.Logging.AddJsonConsole();
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower);
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
    context.ProblemDetails.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier);
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy => policy
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>()
        ?? ["http://localhost:5173", "http://127.0.0.1:5173"])
    .WithMethods("GET").AllowAnyHeader()));

var connectionString = builder.Configuration.GetConnectionString("CrDigital");
if (string.IsNullOrWhiteSpace(connectionString))
{
    var cs = new NpgsqlConnectionStringBuilder
    {
        Host = builder.Configuration["PGR_DB_HOST"] ?? "127.0.0.1",
        Port = int.Parse(builder.Configuration["PGR_DB_PORT"] ?? "55432", System.Globalization.CultureInfo.InvariantCulture),
        Database = builder.Configuration["PGR_DB_NAME"] ?? "pgr_teste",
        Username = builder.Configuration["PGR_DB_USER"] ?? "pgr_dev",
        Password = builder.Configuration["PGR_DB_PASSWORD"] ?? "pgr_dev_password",
        Pooling = true, Timeout = 5, CommandTimeout = 15, MaxPoolSize = 50,
        ApplicationName = "cr-digital"
    };
    connectionString = cs.ConnectionString;
}
builder.Services.AddCrDigitalInfrastructure(connectionString);

var app = builder.Build();
app.UseExceptionHandler();
app.UseCors();
app.Use(async (context, next) =>
{
    var started = Stopwatch.GetTimestamp();
    context.Response.Headers.XContentTypeOptions = "nosniff";
    context.Response.Headers["X-Trace-Id"] = Activity.Current?.Id ?? context.TraceIdentifier;
    await next(context);
    app.Logger.LogInformation("HTTP {Method} {Path} respondeu {StatusCode} em {ElapsedMs} ms; TraceId {TraceId}",
        context.Request.Method, context.Request.Path, context.Response.StatusCode,
        Math.Round(Stopwatch.GetElapsedTime(started).TotalMilliseconds, 2), context.TraceIdentifier);
});
app.MapOpenApi();
app.MapCrDigitalEndpoints();
app.MapGet("/", () => Results.Redirect("/openapi/v1.json")).ExcludeFromDescription();
app.Run();

public partial class Program;
