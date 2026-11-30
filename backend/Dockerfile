
# Build stage
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ["Radiology.Api/Radiology.Api.csproj", "Radiology.Api/"]
COPY ["Radiology.Application/Radiology.Application.csproj", "Radiology.Application/"]
COPY ["Radiology.Domain/Radiology.Domain.csproj", "Radiology.Domain/"]
COPY ["Radiology.Infrastructure/Radiology.Infrastructure.csproj", "Radiology.Infrastructure/"]

RUN dotnet restore "Radiology.Api/Radiology.Api.csproj"

COPY . .
WORKDIR /src/Radiology.Api

RUN dotnet publish "Radiology.Api.csproj" -c Release -o /app/publish /p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:10000
EXPOSE 10000

ENTRYPOINT ["dotnet", "Radiology.Api.dll"]
