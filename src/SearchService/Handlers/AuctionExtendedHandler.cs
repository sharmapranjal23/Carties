using Contracts;
using SearchService.Services;

namespace SearchService.Handlers;

public class AuctionExtendedHandler
{
    public async Task Handle(AuctionExtended message, ISearchIndexStore store)
    {
        var auction = await store.GetByIdAsync(message.AuctionId);
        if (auction == null) return;

        if (message.NewAuctionEnd > auction.AuctionEnd)
        {
            auction.AuctionEnd = message.NewAuctionEnd;
            auction.ExtensionCount = message.ExtensionCount;
            auction.UpdatedAt = DateTime.UtcNow;
            await store.UpsertAsync([auction]);
        }
    }
}
