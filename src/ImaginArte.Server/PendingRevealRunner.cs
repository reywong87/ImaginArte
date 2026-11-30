using ImaginArte.Application.Rooms;

public sealed class PendingRevealRunner(
    IPendingRevealRepository rooms,
    TimeProvider timeProvider,
    RoomRealtimePublisher publisher,
    RoomPresenceTracker presenceTracker)
{
    public async Task<int> RunOnceAsync(CancellationToken cancellationToken = default)
    {
        var revealedRooms = await rooms.RevealDueAsync(timeProvider.GetUtcNow(), cancellationToken);
        foreach (var room in revealedRooms)
        {
            var response = RoomState.FromRoom(room).ToHttpResponse(presenceTracker);
            await publisher.PublishRoomUpdatedAsync(response, cancellationToken);
        }

        var scoredRooms = await rooms.ScoreDueAsync(timeProvider.GetUtcNow(), cancellationToken);
        foreach (var room in scoredRooms)
        {
            var response = RoomState.FromRoom(room).ToHttpResponse(presenceTracker);
            await publisher.PublishRoomUpdatedAsync(response, cancellationToken);
        }

        return revealedRooms.Count + scoredRooms.Count;
    }
}
