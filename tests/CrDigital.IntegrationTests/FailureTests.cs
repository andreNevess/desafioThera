using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;

namespace CrDigital.IntegrationTests;

public sealed class FailureTests
{
    [Theory]
    [InlineData("/health")]
    [InlineData("/api/reunioes")]
    public async Task UnavailableDatabaseReturns503WithoutLeakingConnectionDetails(string path)
    {
        await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<NpgsqlDataSource>();
                services.AddSingleton(_ => NpgsqlDataSource.Create(
                    "Host=127.0.0.1;Port=1;Database=unreachable_test;Username=test_user;Password=never_expose_this;Timeout=1"));
            }));
        using var client = factory.CreateClient();
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain("never_expose_this", body);
        Assert.DoesNotContain("unreachable_test", body);
        Assert.DoesNotContain("Npgsql", body);
        using var json = JsonDocument.Parse(body);
        if (path == "/health")
        {
            Assert.Equal("erro", json.RootElement.GetProperty("status").GetString());
            Assert.Equal("offline", json.RootElement.GetProperty("banco").GetString());
        }
        else
        {
            Assert.Equal(503, json.RootElement.GetProperty("status").GetInt32());
            Assert.True(json.RootElement.TryGetProperty("traceId", out _));
        }
    }
}
