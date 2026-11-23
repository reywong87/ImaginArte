using ImaginArte.Domain;

namespace ImaginArte.Application.Rooms;

public interface IPendingRevealRepository
{
    Task<IReadOnlyCollection<Room>> RevealDueAsync(
        DateTimeOffset now,
        CancellationToken cancellationToken = default);
}
