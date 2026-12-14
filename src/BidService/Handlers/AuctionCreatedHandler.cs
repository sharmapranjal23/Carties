using BidService.Data;
using BidService.Models;
using BidService.Services;
using Contracts;

namespace BidService.Handlers;

public class AuctionCreatedHandler(IBidRepository repository, IBidEventDispatcher dispatcher)
{
    public async Task Handle(AuctionCreated message)
    {
        var auction = new Auction
        {
            Id = message.Id,
            AuctionEnd = message.AuctionEnd,
            StartsAt = message.StartsAt,
            Seller = message.Seller,
            ReservePrice = message.ReservePrice,
            MinBidIncrement = message.MinBidIncrement > 0 ? message.MinBidIncrement : 10000
        };

        await repository.CreateAuctionAsync(auction);

        var auctionEndUtc = new DateTimeOffset(DateTime.SpecifyKind(auction.AuctionEnd, DateTimeKind.Utc));
        await dispatcher.ScheduleAuctionEndAsync(auction.Id, auctionEndUtc);
    }
}
