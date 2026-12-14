using AuctionService.Data;
using Contracts;

namespace AuctionService.Handlers;

public class BidPlacedHandler
{
    public async Task Handle(BidPlaced message, AuctionDbContext dbContext)
    {
        var auction = await dbContext.Auctions.FindAsync(message.AuctionId);
        if (auction == null) return;

        if ((auction.CurrentHighBid == null && message.BidStatus.Contains("Accepted")) ||
            (message.BidStatus.Contains("Accepted") && message.Amount > auction.CurrentHighBid))
        {
            auction.CurrentHighBid = message.Amount;
            auction.UpdatedAt = DateTime.UtcNow;
            await dbContext.SaveChangesAsync();
        }
    }
}
