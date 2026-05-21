FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src
COPY ["PlanningPoker.csproj", "./"]
RUN dotnet restore "PlanningPoker.csproj"
COPY . .
RUN dotnet publish "PlanningPoker.csproj" -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 5561
ENTRYPOINT ["dotnet", "PlanningPoker.dll"]