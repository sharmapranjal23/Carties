using AuctionService.Data;
using AuctionService.Entities;
using Contracts;

namespace AuctionService.Handlers;

public class AuctionFinishedHandler
{
    public async Task Handle(AuctionFinished message, AuctionDbContext dbContext)
    {
        var auction = await dbContext.Auctions.FindAsync(message.AuctionId);
        if (auction == null) return;

        if (message.ItemSold)
        {
            auction.Winner = message.Winner;
            auction.SoldAmount = message.Amount;
        }

        auction.Status = message.ItemSold && (auction.SoldAmount ?? 0) >= auction.ReservePrice
            ? Status.Finished
            : Status.ReserveNotMet;
        auction.UpdatedAt = DateTime.UtcNow;

        await dbContext.SaveChangesAsync();
    }
}
