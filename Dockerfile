FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source
COPY global.json Directory.Build.props ./
COPY src ./src
RUN dotnet restore src/CrDigital.Api/CrDigital.Api.csproj --locked-mode
RUN dotnet publish src/CrDigital.Api/CrDigital.Api.csproj -c Release --no-restore -o /app /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "CrDigital.Api.dll"]
