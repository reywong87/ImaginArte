public sealed class PendingRevealBackgroundService(
    PendingRevealRunner runner,
    ILogger<PendingRevealBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMilliseconds(250));
        do
        {
            try
            {
                await runner.RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Pending storyteller reveals failed.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }
}
