using ImaginArte.Domain;

namespace ImaginArte.Application.Rooms;

public interface IPendingRevealRepository
{
    Task<IReadOnlyCollection<Room>> ScoreDueAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyCollection<Room>> RevealDueAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken = default);
}
