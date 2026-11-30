using ImaginArte.Application.Rooms;
using ImaginArte.Domain;

namespace ImaginArte.Infrastructure.Persistence;

public sealed class InMemoryRoomRepository : IRoomRepository, IPendingRevealRepository
{
    private readonly Lock _gate = new();
    private readonly Dictionary<string, Room> _rooms = new(StringComparer.Ordinal);

    public Task<IReadOnlyCollection<Room>> ScoreDueAsync(
        DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        lock (_gate)
        {
            var scored = new List<Room>();
            foreach (var room in _rooms.Values)
            {
                if (room is { AutomaticReveal: true, Phase: GamePhase.Reveal, ScoreAtUtc: { } deadline }
                    && deadline <= now)
                {
                    room.ScoreRound();
                    scored.Add(Room.Restore(room.ToSnapshot()));
                }
            }

            return Task.FromResult<IReadOnlyCollection<Room>>(scored);
        }
    }

    public Task<IReadOnlyCollection<Room>> RevealDueAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        lock (_gate)
        {
            var revealed = new List<Room>();
            foreach (var room in _rooms.Values)
            {
                if (room.AutomaticReveal && room.Phase == GamePhase.VoteReveal && room.RevealAtUtc <= now)
                {
                    room.RevealStorytellerCardWhenDue(now);
                    revealed.Add(Room.Restore(room.ToSnapshot()));
                }
            }

            return Task.FromResult<IReadOnlyCollection<Room>>(revealed);
        }
    }

    public Task<Room?> GetByCodeAsync(RoomCode code, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(code);
        cancellationToken.ThrowIfCancellationRequested();

        lock (_gate)
        {
            _rooms.TryGetValue(code.Value, out var room);
            return Task.FromResult(room);
        }
    }

    public Task AddAsync(Room room, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(room);
        cancellationToken.ThrowIfCancellationRequested();

        lock (_gate)
        {
            if (!_rooms.TryAdd(room.Code.Value, room))
            {
                throw new RoomAlreadyExistsException(room.Code.Value);
            }
        }

        return Task.CompletedTask;
    }

    public Task SaveAsync(Room room, CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(room);
        cancellationToken.ThrowIfCancellationRequested();

        lock (_gate)
        {
            if (!_rooms.ContainsKey(room.Code.Value))
            {
                throw new RoomNotFoundException(room.Code.Value);
            }

            _rooms[room.Code.Value] = room;
        }

        return Task.CompletedTask;
    }
}
