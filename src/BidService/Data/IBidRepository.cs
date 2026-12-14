using BidService.DTOs;
using BidService.Models;

namespace BidService.Data;

public record BidSubmissionOutcome(
    bool Rejected,
    string? RejectionReason,
    BidDto? PrimaryBid,
    List<BidDto> GeneratedBids,
    Auction? UpdatedAuction,
    bool WasExtended,
    int ExtendedBySeconds,
    string? OutbidUser,
    int? OutbidNewHighBid,
    string? OutbidNewHighBidder);

public interface IBidRepository
{
    Task<Auction?> GetAuctionAsync(string auctionId);
    Task<Bid?> GetHighestBidAsync(string auctionId);
    Task<BidDto> InsertBidAsync(Bid bid);
    Task<IEnumerable<BidDto>> GetBidsForAuctionAsync(string auctionId);
    Task<IEnumerable<BidDto>> GetBidsByUserAsync(string username);
    Task<IEnumerable<BidDto>> GetSuspiciousBidsAsync();
    Task<Auction> CreateAuctionAsync(Auction auction);
    Task MarkAuctionFinishedAsync(string auctionId);
    Task<Bid?> GetWinningBidAsync(string auctionId);
    Task<List<Auction>> GetExpiredUnfinishedAuctionsAsync(DateTime utcNow);
    Task<BidSubmissionOutcome> PlaceBidAtomicAsync(
        Auction auctionSnapshot,
        string bidder,
        int amount,
        string? idempotencyKey,
        bool isProxyCeilingRequest = false);
    Task<ProxyBid?> GetUserProxyBidAsync(string auctionId, string bidder);
}
