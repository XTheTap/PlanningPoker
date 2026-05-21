namespace PlanningPoker.Models;

public class User
{
    public string ConnectionId { get; init; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public bool IsHost { get; set; }
    public string? Vote { get; set; }
}