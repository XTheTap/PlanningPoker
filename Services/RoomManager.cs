using System.Collections.Concurrent;
using PlanningPoker.Models;

namespace PlanningPoker.Services;

public class RoomManager
{
    private readonly ConcurrentDictionary<string, Room> _rooms = new(StringComparer.OrdinalIgnoreCase);
    private readonly ConcurrentDictionary<string, string> _userRooms = new();

    private Room GetRoom(string roomName)
    {
        return _rooms.GetOrAdd(roomName, name => new Room { Name = name });
    }

    public Room? GetRoomByConnectionId(string connectionId)
    {
        return _userRooms.TryGetValue(connectionId, out var roomName) ? GetRoom(roomName) : null;
    }

    public Room? JoinRoom(string roomName, string connectionId, string userName)
    {
        var room = GetRoom(roomName);
        lock (room)
        {
            room.Users.RemoveAll(u => u.ConnectionId == connectionId);
            
            var isFirstUser = room.Users.Count == 0;
            room.Users.Add(new User
            {
                ConnectionId = connectionId,
                Name = userName,
                IsHost = isFirstUser
            });

            _userRooms[connectionId] = roomName;
        }
        return room;
    }

    public Room? RemoveUser(string connectionId)
    {
        if (!_userRooms.TryRemove(connectionId, out var roomName))
        {
            return null;
        }

        if (!_rooms.TryGetValue(roomName, out var room))
        {
            return null;
        }
        
        lock (room)
        {
            var user = room.Users.FirstOrDefault(u => u.ConnectionId == connectionId);
            if (user != null)
            {
                room.Users.Remove(user);
                    
                if (user.IsHost && room.Users.Any())
                {
                    room.Users.First().IsHost = true;
                }
            }

            if (room.Users.Any())
            {
                return room;
            }
            
            _rooms.TryRemove(roomName, out _);
            return null;
        }
    }
}