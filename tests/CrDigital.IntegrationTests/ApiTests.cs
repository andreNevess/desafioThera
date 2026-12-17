using System.Net;
using System.Text.Json;

namespace CrDigital.IntegrationTests;

[Collection("api")]
public sealed class ApiTests(ApiFixture fixture)
{
    private async Task<JsonElement> Get(string path)
    {
        using var response = await fixture.Client.GetAsync(path);
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{path}: {response.StatusCode} {body}");
        using var json = JsonDocument.Parse(body);
        return json.RootElement.Clone();
    }

    [Fact]
    public async Task HealthChecksTheRealDatabase()
    {
        var json = await Get("/health");
        Assert.Equal("ok", json.GetProperty("status").GetString());
    }

    [Fact]
    public async Task PlantCatalogIncludesUnitsWithoutHistory()
    {
        var json = await Get("/api/plantas");
        Assert.Equal(3, json.GetProperty("itens").GetArrayLength());
    }

    [Fact]
    public async Task MeetingFiltersAndAggregatesDoNotMultiplyChildren()
    {
        var json = await Get("/api/reunioes?plantaId=1&nivel=N1");
        var items = json.GetProperty("itens");
        Assert.Equal(1, items.GetArrayLength());
        var meeting = items[0];
        Assert.Equal(1, meeting.GetProperty("id").GetInt64());
        Assert.Equal(2, meeting.GetProperty("total_participantes").GetInt32());
        Assert.Equal(1, meeting.GetProperty("total_presentes").GetInt32());
        Assert.Equal(2, meeting.GetProperty("total_piaps").GetInt32());
        Assert.Equal(1, meeting.GetProperty("total_planos_abertos").GetInt32());
    }

    [Fact]
    public async Task PaginationIsStableAndDoesNotChangeTotalMeaning()
    {
        var first = await Get("/api/reunioes?tamanho=1&pagina=1");
        var second = await Get("/api/reunioes?tamanho=1&pagina=2");
        Assert.Equal(1, first.GetProperty("total").GetInt32());
        Assert.True(first.GetProperty("paginacao").GetProperty("tem_proxima").GetBoolean());
        Assert.NotEqual(first.GetProperty("itens")[0].GetProperty("id").GetInt64(), second.GetProperty("itens")[0].GetProperty("id").GetInt64());
    }

    [Theory]
    [InlineData("/api/reunioes?plantaId=-1")]
    [InlineData("/api/reunioes?plantaId=abc")]
    [InlineData("/api/reunioes?nivel=N6")]
    [InlineData("/api/reunioes?pagina=0")]
    [InlineData("/api/reunioes?tamanho=101")]
    [InlineData("/api/dashboard/1?dias=31")]
    [InlineData("/api/piaps?top3=talvez")]
    [InlineData("/api/escalonamentos?nivelDestino=N0")]
    public async Task InvalidParametersReturnStructured400(string path)
    {
        using var response = await fixture.Client.GetAsync(path);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("json", response.Content.Headers.ContentType?.MediaType ?? "");
    }

    [Theory]
    [InlineData("/api/reunioes/999999/resumo")]
    [InlineData("/api/dashboard/999999")]
    [InlineData("/api/piaps/999999")]
    public async Task MissingResourceIs404(string path)
    {
        using var response = await fixture.Client.GetAsync(path);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task SummaryContainsAssociationsAndOrdersPillars()
    {
        var summary = await Get("/api/reunioes/1/resumo");
        Assert.Equal(2, summary.GetProperty("participantes").GetArrayLength());
        Assert.Equal(150, summary.GetProperty("tempo_total_pilares_segundos").GetInt32());
        Assert.Equal(2, summary.GetProperty("pilares")[0].GetProperty("pilar_id").GetInt32());
        Assert.Equal(2, summary.GetProperty("planos_acao").GetArrayLength());
        var plan = summary.GetProperty("planos_acao").EnumerateArray().Single(x => x.GetProperty("id").GetInt64() == 1);
        Assert.Equal("Comentário do plano", Assert.Single(plan.GetProperty("comentarios").EnumerateArray()).GetProperty("texto").GetString());
        Assert.Equal(2, summary.GetProperty("piaps").GetArrayLength());
        Assert.Equal("Comentário da reunião", summary.GetProperty("comentarios")[0].GetProperty("texto").GetString());
    }

    [Fact]
    public async Task OeeAndOverrideRulesAreConsistentAcrossEndpoints()
    {
        var summary = await Get("/api/reunioes/1/resumo");
        var dashboard = await Get("/api/dashboard/1?dias=2");
        var detail = summary.GetProperty("indicadores").EnumerateArray().ToArray();
        var kpis = dashboard.GetProperty("snapshots")[0].GetProperty("kpis").EnumerateArray().ToArray();
        Assert.Equal(4, detail.Length);
        Assert.Equal(4, kpis.Length);
        var oee = detail.Single(x => x.GetProperty("indicador_id").GetInt32() == 4);
        Assert.Equal("AMARELO", oee.GetProperty("semaforo").GetString());
        Assert.Equal(86, oee.GetProperty("meta").GetDouble());
        Assert.Equal("AMARELO", kpis.Single(x => x.GetProperty("indicador_id").GetInt32() == 4).GetProperty("semaforo").GetString());
        Assert.Equal(0, detail.Single(x => x.GetProperty("indicador_id").GetInt32() == 2).GetProperty("valor_efetivo").GetDouble());
        var waste = detail.Single(x => x.GetProperty("indicador_id").GetInt32() == 3);
        Assert.Equal(4, waste.GetProperty("real").GetDouble());
        Assert.Equal(2.5, waste.GetProperty("valor_efetivo").GetDouble());
    }

    [Fact]
    public async Task EmptyHistoryRemainsEmptyRatherThanFabricatingMetrics()
    {
        var dashboard = await Get("/api/dashboard/3");
        Assert.Equal(0, dashboard.GetProperty("snapshots").GetArrayLength());
        var list = await Get("/api/reunioes?plantaId=3");
        Assert.Equal(0, list.GetProperty("itens").GetArrayLength());
    }

    [Fact]
    public async Task PiapFiltersAndDetailPreserveTraceability()
    {
        var list = await Get("/api/piaps?plantaId=1&status=ABERTO&top3=true");
        Assert.Equal(1, list.GetProperty("itens").GetArrayLength());
        var piap = await Get("/api/piaps/1");
        Assert.Equal(2, piap.GetProperty("escalonamentos").GetArrayLength());
        Assert.Equal("Comentário do PIAP", piap.GetProperty("comentarios")[0].GetProperty("texto").GetString());
        Assert.Empty(piap.GetProperty("alertas_rastreabilidade").EnumerateArray());
        var escalations = await Get("/api/escalonamentos?plantaId=1&nivelDestino=N3");
        var escalation = Assert.Single(escalations.GetProperty("itens").EnumerateArray());
        Assert.Equal(1, escalation.GetProperty("campo_escalonado_id").GetInt64());
        Assert.Equal(1, escalation.GetProperty("escalonamento_anterior").GetProperty("id").GetInt64());
    }

    [Theory]
    [InlineData("/api/reunioes")]
    [InlineData("/api/piaps")]
    [InlineData("/api/escalonamentos")]
    public async Task QueryCountDoesNotGrowWithPageSize(string path)
    {
        var small = await Get(path + "?tamanho=1");
        var large = await Get(path + "?tamanho=100");
        Assert.Equal(small.GetProperty("consultas_sql").GetInt32(), large.GetProperty("consultas_sql").GetInt32());
        Assert.InRange(large.GetProperty("consultas_sql").GetInt32(), 1, 8);
    }
}
