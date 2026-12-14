using Contracts;
using SearchService.Services;

namespace SearchService.Handlers;

public class BidPlacedHandler
{
    public async Task Handle(BidPlaced message, ISearchIndexStore store)
    {
        var auction = await store.GetByIdAsync(message.AuctionId);
        if (auction == null) return;

        if ((auction.CurrentHighBid == null && message.BidStatus.Contains("Accepted")) ||
            (message.BidStatus.Contains("Accepted") && message.Amount > auction.CurrentHighBid))
        {
            auction.CurrentHighBid = message.Amount;
            auction.UpdatedAt = DateTime.UtcNow;
            await store.UpsertAsync([auction]);
        }
    }
}
