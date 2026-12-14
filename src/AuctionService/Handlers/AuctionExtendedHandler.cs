using AuctionService.Data;
using Contracts;

namespace AuctionService.Handlers;

public class AuctionExtendedHandler
{
    public async Task Handle(AuctionExtended message, AuctionDbContext dbContext)
    {
        var auction = await dbContext.Auctions.FindAsync(message.AuctionId);
        if (auction == null) return;

        if (message.NewAuctionEnd > auction.AuctionEnd)
        {
            auction.AuctionEnd = message.NewAuctionEnd;
            auction.ExtensionCount = message.ExtensionCount;
            auction.UpdatedAt = DateTime.UtcNow;
            await dbContext.SaveChangesAsync();
        }
    }
}
