using BidService.Data;
using BidService.Messages;
using BidService.Services;
using Contracts;

namespace BidService.Handlers;

public class CheckAuctionEndedHandler(IBidRepository repository, IBidEventDispatcher dispatcher)
{
    public async Task Handle(CheckAuctionEnded message)
    {
        var auction = await repository.GetAuctionAsync(message.AuctionId);
        if (auction == null || auction.Finished) return;
        if (auction.AuctionEnd > DateTime.UtcNow) return;

        await repository.MarkAuctionFinishedAsync(auction.Id);
        var winningBid = await repository.GetWinningBidAsync(auction.Id);

        await dispatcher.PublishAsync(new AuctionFinished
        {
            ItemSold = winningBid != null,
            AuctionId = auction.Id,
            Winner = winningBid?.Bidder,
            Amount = winningBid?.Amount ?? 0,
            Seller = auction.Seller,
        }, "auction-finished");
    }
}
