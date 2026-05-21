using Microsoft.AspNetCore.SignalR;
using PlanningPoker.Services;

namespace PlanningPoker.Hubs;

public class PokerHub(RoomManager stateService) : Hub
{
    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var room = stateService.RemoveUser(Context.ConnectionId);
        if (room != null)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, room.Name);
            await Clients.Group(room.Name).SendAsync("RoomUpdated", room);
        }
        await base.OnDisconnectedAsync(exception);
    }

    public async Task JoinRoom(string roomName, string userName)
    {
        if (string.IsNullOrWhiteSpace(userName)) return;
        
        var room = stateService.JoinRoom(roomName, Context.ConnectionId, userName);
        if (room != null)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, room.Name);
            await Clients.Group(room.Name).SendAsync("RoomUpdated", room);
        }
    }

    public async Task Vote(string voteValue)
    {
        var room = stateService.GetRoomByConnectionId(Context.ConnectionId);
        if (room == null) return;

        lock (room)
        {
            if (room.IsRevealed) return; 

            var user = room.Users.FirstOrDefault(u => u.ConnectionId == Context.ConnectionId);
            user?.Vote = user.Vote == voteValue ? null : voteValue;
        }

        await Clients.Group(room.Name).SendAsync("RoomUpdated", room);
    }

    public async Task RevealVotes()
    {
        var room = stateService.GetRoomByConnectionId(Context.ConnectionId);
        if (room == null) return;

        lock (room)
        {
            var user = room.Users.FirstOrDefault(u => u.ConnectionId == Context.ConnectionId);
            if (user is not { IsHost: true }) return;

            room.IsRevealed = true;
        }

        await Clients.Group(room.Name).SendAsync("RoomUpdated", room);
    }

    public async Task StartNewRound()
    {
        var room = stateService.GetRoomByConnectionId(Context.ConnectionId);
        if (room == null) return;

        lock (room)
        {
            var user = room.Users.FirstOrDefault(u => u.ConnectionId == Context.ConnectionId);
            if (user is not { IsHost: true }) return;

            room.IsRevealed = false;
            room.Round++;
            foreach (var u in room.Users)
            {
                u.Vote = null;
            }
        }

        await Clients.Group(room.Name).SendAsync("RoomUpdated", room);
    }

    public async Task SendEmoji(string targetConnectionId, string emoji)
    {
        var room = stateService.GetRoomByConnectionId(Context.ConnectionId);
        if (room == null)
        {
            return;
        }

        if (string.IsNullOrEmpty(emoji) || emoji.Length > 4)
        {
            return;
        }

        await Clients.Group(room.Name).SendAsync("EmojiReceived", Context.ConnectionId, targetConnectionId, emoji);
    }
}