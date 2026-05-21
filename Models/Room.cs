using PlanningPoker.Models;

public class Room
{
    public string Name { get; init; } = string.Empty;
    public List<User> Users { get; } = [];
    public bool IsRevealed { get; set; }
    public int Round { get; set; } = 1;
}