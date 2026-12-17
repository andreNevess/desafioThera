using CrDigital.Core;
using Microsoft.AspNetCore.Diagnostics;
using Npgsql;

namespace CrDigital.Api;

public sealed class ApiExceptionHandler(ILogger<ApiExceptionHandler> logger, IProblemDetailsService problems)
    : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken ct)
    {
        if (exception is OperationCanceledException && context.RequestAborted.IsCancellationRequested)
        {
            context.Response.StatusCode = 499;
            return true;
        }
        var (status, title, detail) = exception switch
        {
            InvalidQueryException => (400, "Parâmetro inválido", exception.Message),
            NpgsqlException or TimeoutException => (503, "Serviço temporariamente indisponível", "Não foi possível consultar os dados. Tente novamente."),
            _ => (500, "Erro interno", "Não foi possível concluir a consulta. Informe o identificador da requisição ao suporte.")
        };
        if (status >= 500) logger.LogError(exception, "Falha de consulta. TraceId {TraceId}", context.TraceIdentifier);
        context.Response.StatusCode = status;
        var problem = new Microsoft.AspNetCore.Mvc.ProblemDetails
        {
            Status = status, Title = title, Detail = detail, Instance = context.Request.Path,
            Type = $"https://httpstatuses.com/{status}"
        };
        if (exception is InvalidQueryException invalid)
            problem.Extensions["errors"] = new Dictionary<string, string[]> { [invalid.Parameter] = [invalid.Message] };
        await problems.WriteAsync(new ProblemDetailsContext { HttpContext = context, ProblemDetails = problem, Exception = exception });
        return true;
    }
}
