using BidService.Data;
using BidService.Handlers;
using BidService.Messages;

namespace BidService.Services;

public class AuctionClosingBackgroundService(
    IServiceProvider serviceProvider,
    ILogger<AuctionClosingBackgroundService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = serviceProvider.CreateScope();
                var repo = scope.ServiceProvider.GetRequiredService<IBidRepository>();
                var handler = scope.ServiceProvider.GetRequiredService<CheckAuctionEndedHandler>();

                var expired = await repo.GetExpiredUnfinishedAuctionsAsync(DateTime.UtcNow);
                foreach (var auction in expired)
                {
                    await handler.Handle(new CheckAuctionEnded(auction.Id));
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Error in AuctionClosingBackgroundService sweep");
            }

            await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken);
        }
    }
}
