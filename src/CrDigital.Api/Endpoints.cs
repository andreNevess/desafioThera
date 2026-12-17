using System.Diagnostics;
using CrDigital.Core;
using Npgsql;

namespace CrDigital.Api;

public sealed record PaginationDto(int Pagina, int Tamanho, bool TemProxima);
public sealed record ListResponse<T>(int Total, double TempoMs, int ConsultasSql,
    IReadOnlyList<T> Itens, PaginationDto? Paginacao = null, long? TotalRegistros = null);
public sealed record HealthDto(string Status, string Servico, string Banco);

public static class Endpoints
{
    public static void MapCrDigitalEndpoints(this WebApplication app)
    {
        app.MapGet("/health", async (ICrDigitalQueries queries, ILogger<Program> logger, CancellationToken ct) =>
        {
            var healthy = false;
            try { healthy = await queries.HealthAsync(ct); }
            catch (Exception ex) when (ex is NpgsqlException or TimeoutException)
            {
                logger.LogWarning(ex, "PostgreSQL indisponível na verificação de saúde.");
            }
            return Results.Json(new HealthDto(healthy ? "ok" : "erro", "cr-digital", healthy ? "postgres" : "offline"),
                statusCode: healthy ? StatusCodes.Status200OK : StatusCodes.Status503ServiceUnavailable);
        }).WithName("Health").WithSummary("Verifica serviço e conexão PostgreSQL")
            .Produces<HealthDto>().Produces<HealthDto>(503);

        app.MapGet("/api/plantas", async (ICrDigitalQueries queries, CancellationToken ct) =>
        {
            var started = Stopwatch.GetTimestamp();
            var items = await queries.GetPlantsAsync(ct);
            return Results.Ok(new ListResponse<PlantDto>(items.Count, Elapsed(started), queries.QueryCount, items));
        }).WithName("ListarPlantas").WithTags("Plantas").WithSummary("Lista plantas para seleção na interface")
            .Produces<ListResponse<PlantDto>>().ProducesProblem(503);

        app.MapGet("/api/reunioes", async (ICrDigitalQueries queries, CancellationToken ct,
            string? plantaId, string? nivel, string? turno, string? pagina, string? tamanho) =>
        {
            var started = Stopwatch.GetTimestamp();
            var page = QueryInput.Page(pagina, tamanho, 12);
            var filter = new MeetingFilter(QueryInput.OptionalId(plantaId), QueryInput.Level(nivel), QueryInput.Shift(turno), page);
            var result = await queries.GetMeetingsAsync(filter, ct);
            return Results.Ok(Envelope(result, page, started, queries.QueryCount));
        }).WithName("ListarReunioes").WithTags("Reuniões").WithSummary("Consulta reuniões com presença e pendências")
            .Produces<ListResponse<MeetingDto>>().ProducesProblem(400).ProducesProblem(503);

        app.MapGet("/api/reunioes/{id}/resumo", async (string id, ICrDigitalQueries queries, CancellationToken ct) =>
        {
            var started = Stopwatch.GetTimestamp();
            var result = await queries.GetMeetingSummaryAsync(QueryInput.Id(id), ct);
            return result is null ? Missing("Reunião não encontrada")
                : Results.Ok(result with { TempoMs = Elapsed(started), ConsultasSql = queries.QueryCount });
        }).WithName("ConsultarResumoReuniao").WithTags("Reuniões").WithSummary("Resumo completo de uma reunião")
            .Produces<MeetingSummaryDto>().ProducesProblem(400).ProducesProblem(404).ProducesProblem(503);

        app.MapGet("/api/dashboard/{plantaId}", async (string plantaId, ICrDigitalQueries queries, CancellationToken ct, string? dias) =>
        {
            var started = Stopwatch.GetTimestamp();
            var result = await queries.GetDashboardAsync(QueryInput.Integer(plantaId, "plantaId", 1, int.MaxValue),
                QueryInput.Integer(dias, "dias", 1, 30, 10), ct);
            return result is null ? Missing("Planta não encontrada")
                : Results.Ok(result with { TempoMs = Elapsed(started), ConsultasSql = queries.QueryCount });
        }).WithName("ConsultarDashboard").WithTags("Indicadores").WithSummary("Snapshots e medições por planta")
            .WithDescription("dias preserva a semântica legada: quantidade de snapshots (1–30), não intervalo de calendário. Metas diárias usam o maior ID como desempate técnico. Valores de snapshot e medições são fontes distintas.")
            .Produces<DashboardDto>().ProducesProblem(400).ProducesProblem(404).ProducesProblem(503);

        app.MapGet("/api/piaps", async (ICrDigitalQueries queries, CancellationToken ct,
            string? plantaId, string? status, string? top3, string? pagina, string? tamanho) =>
        {
            var started = Stopwatch.GetTimestamp();
            var page = QueryInput.Page(pagina, tamanho, 12);
            var filter = new PiapFilter(QueryInput.OptionalId(plantaId), QueryInput.PiapStatus(status), QueryInput.Boolean(top3, "top3"), page);
            return Results.Ok(Envelope(await queries.GetPiapsAsync(filter, ct), page, started, queries.QueryCount));
        }).WithName("ListarPiaps").WithTags("Ocorrências").WithSummary("Consulta anomalias, cadeias e comentários recentes")
            .Produces<ListResponse<PiapDto>>().ProducesProblem(400).ProducesProblem(503);

        app.MapGet("/api/piaps/{id}", async (string id, ICrDigitalQueries queries, CancellationToken ct) =>
        {
            var result = await queries.GetPiapAsync(QueryInput.Id(id), ct);
            return result is null ? Missing("PIAP não encontrado") : Results.Ok(result);
        }).WithName("ConsultarPiap").WithTags("Ocorrências").WithSummary("Consulta um PIAP e sua cadeia completa")
            .Produces<PiapDto>().ProducesProblem(400).ProducesProblem(404).ProducesProblem(503);

        app.MapGet("/api/escalonamentos", async (ICrDigitalQueries queries, CancellationToken ct,
            string? plantaId, string? nivelOrigem, string? nivelDestino, string? pagina, string? tamanho) =>
        {
            var started = Stopwatch.GetTimestamp();
            var page = QueryInput.Page(pagina, tamanho, 15);
            var filter = new EscalationFilter(QueryInput.OptionalId(plantaId),
                QueryInput.Level(nivelOrigem, "nivelOrigem"), QueryInput.Level(nivelDestino, "nivelDestino"), page);
            return Results.Ok(Envelope(await queries.GetEscalationsAsync(filter, ct), page, started, queries.QueryCount));
        }).WithName("ListarEscalonamentos").WithTags("Ocorrências").WithSummary("Eventos de escalonamento e antecedentes")
            .Produces<ListResponse<EscalationDto>>().ProducesProblem(400).ProducesProblem(503);
    }

    private static ListResponse<T> Envelope<T>(QueryPage<T> result, PageRequest page, long started, int queries) =>
        new(result.Items.Count, Elapsed(started), queries, result.Items,
            new(page.Pagina, page.Tamanho, result.HasNext), result.TotalRecords);

    private static IResult Missing(string title) => Results.Problem(statusCode: 404, title: title,
        detail: "Não existe registro com o identificador informado.");
    private static double Elapsed(long start) => Math.Round(Stopwatch.GetElapsedTime(start).TotalMilliseconds, 2);
}
