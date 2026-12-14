using Contracts;
using SearchService.Services;

namespace SearchService.Handlers;

public class AuctionFinishedHandler
{
    public async Task Handle(AuctionFinished message, ISearchIndexStore store)
    {
        var auction = await store.GetByIdAsync(message.AuctionId);
        if (auction == null) return;

        if (message.ItemSold)
        {
            auction.Winner = message.Winner;
            auction.SoldAmount = message.Amount;
        }

        auction.Status = message.ItemSold && (auction.SoldAmount ?? 0) >= auction.ReservePrice
            ? "Finished"
            : "ReserveNotMet";
        auction.UpdatedAt = DateTime.UtcNow;

        await store.UpsertAsync([auction]);
    }
}
