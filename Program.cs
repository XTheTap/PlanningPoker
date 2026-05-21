using PlanningPoker.Hubs;
using PlanningPoker.Services;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(serverOptions =>
{
    serverOptions.ListenAnyIP(5561); 
});

builder.Services.AddSignalR();
builder.Services.AddSingleton<RoomManager>();

var app = builder.Build();

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapHub<PokerHub>("/pokerhub");

app.MapFallbackToFile("index.html");

app.Run();