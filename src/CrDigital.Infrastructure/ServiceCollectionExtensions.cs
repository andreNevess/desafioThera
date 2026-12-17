using CrDigital.Core;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace CrDigital.Infrastructure;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddCrDigitalInfrastructure(this IServiceCollection services, string connectionString)
    {
        var options = new NpgsqlConnectionStringBuilder(connectionString)
        {
            Pooling = true,
            ApplicationName = "cr-digital",
            Timeout = 10,
            CommandTimeout = 30
        };
        services.AddSingleton(_ => NpgsqlDataSource.Create(options.ConnectionString));
        services.AddScoped<ICrDigitalQueries, PostgresQueries>();
        return services;
    }
}
