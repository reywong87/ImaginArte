using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using ImaginArte.Application.Rooms;
using ImaginArte.Infrastructure.Persistence;
using ImaginArte.Domain;

namespace ImaginArte.Server.Tests;

public sealed class RoomCleanupRegistrationTests
{
    [Fact]
    public async Task PendingRevealRunner_RevealsWithoutConnectedTvAndDoesNotScore()
    {
        using var application = CreateApplication("InMemory", cleanupEnabled: false);
        var repository = application.Services.GetRequiredService<IRoomRepository>();
        var room = Room.Create(new RoomCode("AUTO12"), automaticReveal: true);
        var alice = PlayerId.New();
        var bob = PlayerId.New();
        var carla = PlayerId.New();
        room.Join(alice, "Alice", AvatarId.Fox);
        room.Join(bob, "Bob", AvatarId.Owl);
        room.Join(carla, "Carla", AvatarId.Deer);
        room.StartGame();
        room.ChooseStorytellerCard(alice, room.GetHandFor(alice).First().Id, "A clue");
        room.SubmitGuessCard(bob, room.GetHandFor(bob).First().Id);
        room.SubmitGuessCard(carla, room.GetHandFor(carla).First().Id);
        var card = room.VotingCardOwnerships.Single(item => item.IsStorytellerCard).VotingCardId;
        room.CastVote(bob, card, DateTimeOffset.UtcNow.AddSeconds(-10));
        room.CastVote(carla, card, DateTimeOffset.UtcNow.AddSeconds(-10));
        await repository.AddAsync(room);

        var runner = application.Services.GetRequiredService<PendingRevealRunner>();
        await runner.RunOnceAsync();

        var saved = await repository.GetByCodeAsync(room.Code);
        Assert.NotNull(saved);
        Assert.Equal(GamePhase.Reveal, saved.Phase);
        Assert.Empty(saved.RoundScores);
        Assert.Equal(0, await runner.RunOnceAsync());
    }

    [Fact]
    public async Task PendingRevealRunner_ScoresWithoutConnectedTvOnlyOnce()
    {
        using var application = CreateApplication("InMemory", cleanupEnabled: false);
        var repository = application.Services.GetRequiredService<IRoomRepository>();
        var room = Room.Create(new RoomCode("AUTO13"), automaticReveal: true);
        var alice = PlayerId.New();
        var bob = PlayerId.New();
        var carla = PlayerId.New();
        room.Join(alice, "Alice", AvatarId.Fox);
        room.Join(bob, "Bob", AvatarId.Owl);
        room.Join(carla, "Carla", AvatarId.Deer);
        room.StartGame();
        room.ChooseStorytellerCard(alice, room.GetHandFor(alice).First().Id, "A clue");
        room.SubmitGuessCard(bob, room.GetHandFor(bob).First().Id);
        room.SubmitGuessCard(carla, room.GetHandFor(carla).First().Id);
        var card = room.VotingCardOwnerships.Single(item => item.IsStorytellerCard).VotingCardId;
        var closedAt = DateTimeOffset.UtcNow.AddMinutes(-1);
        room.CastVote(bob, card, closedAt);
        room.CastVote(carla, card, closedAt);
        room.RevealStorytellerCardWhenDue(closedAt.AddSeconds(4));
        await repository.AddAsync(room);

        var runner = application.Services.GetRequiredService<PendingRevealRunner>();
        Assert.Equal(1, await runner.RunOnceAsync());
        Assert.Equal(0, await runner.RunOnceAsync());
        var saved = await repository.GetByCodeAsync(room.Code);
        Assert.NotNull(saved);
        Assert.Equal(GamePhase.Scoring, saved.Phase);
        Assert.Equal(4, saved.Scoreboard.Sum(score => score.TotalPoints));
    }

    [Fact]
    public void SQLiteProvider_WithCleanupEnabled_RegistersCleanupServices()
    {
        using var database = TemporarySqliteDatabase.Create();
        using var application = CreateApplication(
            "SQLite",
            cleanupEnabled: true,
            database.ConnectionString);

        var hostedServices = application.Services.GetServices<IHostedService>();

        Assert.Contains(
            hostedServices,
            service => service is RoomCleanupBackgroundService);
        Assert.NotNull(application.Services.GetService<RoomCleanupRunner>());
    }

    [Fact]
    public void SQLiteProvider_WithCleanupDisabled_DoesNotRegisterCleanupServices()
    {
        using var database = TemporarySqliteDatabase.Create();
        using var application = CreateApplication(
            "SQLite",
            cleanupEnabled: false,
            database.ConnectionString);

        var hostedServices = application.Services.GetServices<IHostedService>();

        Assert.DoesNotContain(
            hostedServices,
            service => service is RoomCleanupBackgroundService);
        Assert.Null(application.Services.GetService<RoomCleanupRunner>());
    }

    [Fact]
    public void InMemoryProvider_WithCleanupEnabled_DoesNotRegisterCleanupServices()
    {
        using var application = CreateApplication(
            "InMemory",
            cleanupEnabled: true);

        var hostedServices = application.Services.GetServices<IHostedService>();

        Assert.DoesNotContain(
            hostedServices,
            service => service is RoomCleanupBackgroundService);
        Assert.Null(application.Services.GetService<RoomCleanupRunner>());
    }

    [Fact]
    public void PostgreSQLProvider_RegistersPostgresRoomRepository()
    {
        using var application = CreateApplication(
            "PostgreSQL",
            cleanupEnabled: false,
            connectionString: "Host=localhost;Database=imagora;Username=imagora;Password=imagora");

        var roomRepository = application.Services.GetRequiredService<IRoomRepository>();
        var cleanupRepository = application.Services.GetRequiredService<IRoomCleanupRepository>();

        Assert.IsType<PostgresRoomRepository>(roomRepository);
        Assert.Same(roomRepository, cleanupRepository);
    }

    [Fact]
    public void PostgreSQLProvider_WithEmptyConnectionString_FailsWithClearMessage()
    {
        var exception = Assert.Throws<InvalidOperationException>(() =>
        {
            using var application = CreateApplication(
                "PostgreSQL",
                cleanupEnabled: false,
                connectionString: " ");

            _ = application.Services;
        });

        Assert.Contains(
            "PostgreSQL persistence requires a non-empty Persistence:ConnectionString",
            exception.Message);
        Assert.Contains("Persistence__ConnectionString", exception.Message);
    }

    [Fact]
    public void PostgreSQLProvider_WithCleanupEnabled_RegistersCleanupServices()
    {
        using var application = CreateApplication(
            "PostgreSQL",
            cleanupEnabled: true,
            connectionString: "Host=localhost;Database=imagora;Username=imagora;Password=imagora");

        var hostedServices = application.Services.GetServices<IHostedService>();

        Assert.Contains(
            hostedServices,
            service => service is RoomCleanupBackgroundService);
        Assert.NotNull(application.Services.GetService<RoomCleanupRunner>());
    }

    private static WebApplicationFactory<Program> CreateApplication(
        string persistenceProvider,
        bool cleanupEnabled,
        string? connectionString = null)
    {
        return new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder =>
            {
                builder.UseSetting("Persistence:Provider", persistenceProvider);
                builder.UseSetting("RoomCleanup:Enabled", cleanupEnabled.ToString());
                builder.UseSetting("RoomCleanup:InactiveRoomTtlHours", "12");
                builder.UseSetting("RoomCleanup:IntervalMinutes", "30");

                if (connectionString is not null)
                {
                    builder.UseSetting(
                        "Persistence:ConnectionString",
                        connectionString);
                }
            });
    }

    private sealed class TemporarySqliteDatabase : IDisposable
    {
        private TemporarySqliteDatabase(string path)
        {
            Path = path;
            ConnectionString = $"Data Source={Path}";
        }

        private string Path { get; }

        public string ConnectionString { get; }

        public static TemporarySqliteDatabase Create()
        {
            var path = System.IO.Path.Combine(
                System.IO.Path.GetTempPath(),
                $"imagora-{Guid.NewGuid():N}.db");

            return new TemporarySqliteDatabase(path);
        }

        public void Dispose()
        {
            DeleteIfExists(Path);
            DeleteIfExists($"{Path}-shm");
            DeleteIfExists($"{Path}-wal");
        }

        private static void DeleteIfExists(string path)
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
    }
}
