using System.Net.Http.Json;
using AuctionService.Data;
using Contracts;
using Wolverine.EntityFrameworkCore;

namespace AuctionService.Services;

public interface IAuctionEventDispatcher
{
    Task SaveAndPublishAsync<T>(T integrationEvent, string eventRoute, CancellationToken ct = default) where T : class;
}

public class AuctionEventDispatcher(
    AuctionDbContext dbContext,
    IServiceProvider serviceProvider,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    ILogger<AuctionEventDispatcher> logger) : IAuctionEventDispatcher
{
    public async Task SaveAndPublishAsync<T>(T integrationEvent, string eventRoute, CancellationToken ct = default) where T : class
    {
        var provider = config["Messaging:Provider"] ?? "RabbitMQ";

        if (string.Equals(provider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
        {
            var outbox = serviceProvider.GetRequiredService<IDbContextOutbox<AuctionDbContext>>();
            await outbox.PublishAsync(integrationEvent);
            await outbox.SaveChangesAndFlushMessagesAsync();
            return;
        }

        await dbContext.SaveChangesAsync(ct);

        var targets = new[]
        {
            config["ServiceUrls:BidService"],
            config["ServiceUrls:SearchService"],
            config["ServiceUrls:NotificationService"]
        }.Where(u => !string.IsNullOrWhiteSpace(u)).Distinct().ToArray();

        if (targets.Length == 0) return;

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
                    logger.LogWarning("Local relay to {Target}/internal/events/{Route} returned {Status}", baseUrl, eventRoute, resp.StatusCode);
                }
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Local relay to {Target}/internal/events/{Route} failed (service may still be booting)", baseUrl, eventRoute);
            }
        }
    }
}
