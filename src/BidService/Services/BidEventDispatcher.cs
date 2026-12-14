using System.Net.Http.Json;
using Wolverine;

namespace BidService.Services;

public interface IBidEventDispatcher
{
    Task PublishAsync<T>(T integrationEvent, string eventRoute, CancellationToken ct = default) where T : class;
    Task ScheduleAuctionEndAsync(string auctionId, DateTimeOffset auctionEndUtc);
}

public class BidEventDispatcher(
    IServiceProvider serviceProvider,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    ILogger<BidEventDispatcher> logger) : IBidEventDispatcher
{
    public async Task PublishAsync<T>(T integrationEvent, string eventRoute, CancellationToken ct = default) where T : class
    {
        var provider = config["Messaging:Provider"] ?? "RabbitMQ";
        if (string.Equals(provider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
        {
            var bus = serviceProvider.GetRequiredService<IMessageBus>();
            await bus.PublishAsync(integrationEvent);
            return;
        }

        var targets = new[]
        {
            config["ServiceUrls:AuctionService"],
            config["ServiceUrls:SearchService"],
            config["ServiceUrls:NotificationService"]
        }.Where(u => !string.IsNullOrWhiteSpace(u)).Distinct().ToArray();

        var internalKey = config["InternalEventKey"] ?? "apexbid-local-relay-key";
        var client = httpClientFactory.CreateClient("InternalRelay");

        foreach (var baseUrl in targets)
        {
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, $"{baseUrl!.TrimEnd('/')}/internal/events/{eventRoute}");
                req.Headers.Add("X-Internal-Event-Key", internalKey);
                req.Content = JsonContent.Create(integrationEvent);
                using var resp = await client.SendAsync(req, ct);
                if (!resp.IsSuccessStatusCode)
                {
                    logger.LogWarning("BidService local relay to {Target}/internal/events/{Route} returned {Status}", baseUrl, eventRoute, resp.StatusCode);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "BidService local relay to {Target}/internal/events/{Route} failed", baseUrl, eventRoute);
            }
        }
    }

    public async Task ScheduleAuctionEndAsync(string auctionId, DateTimeOffset auctionEndUtc)
    {
        var provider = config["Messaging:Provider"] ?? "RabbitMQ";
        if (string.Equals(provider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
        {
            var bus = serviceProvider.GetRequiredService<IMessageBus>();
            await bus.ScheduleAsync(new Messages.CheckAuctionEnded(auctionId), auctionEndUtc);
        }
        // In HttpRelay mode, AuctionClosingBackgroundService polls expired auctions every 5 seconds.
    }
}
