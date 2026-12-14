using System.Security.Claims;
using BidService.Data;
using BidService.Services;
using Contracts;
using Mapster;

namespace BidService.Endpoints;

public static class BidEndpoints
{
    public record ProxyBidRequest(string AuctionId, int MaxAmount, string? IdempotencyKey = null);

    public static void MapBidEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/bids");

        group.MapPost("/", PlaceBid).RequireAuthorization();
        group.MapPost("/proxy", PlaceProxyBid).RequireAuthorization();
        group.MapGet("/proxy/{auctionId}", GetMyProxyBid).RequireAuthorization();
        group.MapGet("/my-bids", GetMyBids).RequireAuthorization();
        group.MapGet("/suspicious", GetSuspiciousBids).RequireAuthorization(policy => policy.RequireRole("Admin"));
        group.MapGet("/{auctionId}", GetBidsForAuction);
    }

    private static async Task<IResult> PlaceBid(
        string auctionId,
        int amount,
        HttpRequest request,
        ClaimsPrincipal user,
        IBidRepository repository,
        IBidEventDispatcher dispatcher,
        GrpcAuctionClient grpcClient)
    {
        var bidder = user.Identity?.Name;
        if (string.IsNullOrWhiteSpace(bidder)) return Results.Unauthorized();
        if (amount <= 0) return Results.BadRequest("Bid amount must be positive.");

        var auction = await repository.GetAuctionAsync(auctionId) ?? grpcClient.GetAuction(auctionId);
        if (auction == null) return Results.NotFound("Auction not found.");

        var idempotencyKey = request.Headers["Idempotency-Key"].FirstOrDefault();
        var outcome = await repository.PlaceBidAtomicAsync(auction, bidder, amount, idempotencyKey, isProxyCeilingRequest: false);

        if (outcome.Rejected)
        {
            return Results.BadRequest(outcome.RejectionReason);
        }

        await PublishOutcomeEventsAsync(outcome, dispatcher);
        return Results.Ok(outcome.PrimaryBid);
    }

    private static async Task<IResult> PlaceProxyBid(
        ProxyBidRequest body,
        HttpRequest request,
        ClaimsPrincipal user,
        IBidRepository repository,
        IBidEventDispatcher dispatcher,
        GrpcAuctionClient grpcClient)
    {
        var bidder = user.Identity?.Name;
        if (string.IsNullOrWhiteSpace(bidder)) return Results.Unauthorized();
        if (body.MaxAmount <= 0) return Results.BadRequest("Maximum proxy bid must be positive.");

        var auction = await repository.GetAuctionAsync(body.AuctionId) ?? grpcClient.GetAuction(body.AuctionId);
        if (auction == null) return Results.NotFound("Auction not found.");

        var idempotencyKey = body.IdempotencyKey ?? request.Headers["Idempotency-Key"].FirstOrDefault();
        var outcome = await repository.PlaceBidAtomicAsync(auction, bidder, body.MaxAmount, idempotencyKey, isProxyCeilingRequest: true);

        if (outcome.Rejected)
        {
            return Results.BadRequest(outcome.RejectionReason);
        }

        await PublishOutcomeEventsAsync(outcome, dispatcher);
        return Results.Ok(new
        {
            proxyMaxAmount = body.MaxAmount,
            latestBid = outcome.PrimaryBid,
            generatedBids = outcome.GeneratedBids,
            extended = outcome.WasExtended,
            newAuctionEnd = outcome.UpdatedAuction?.AuctionEnd
        });
    }

    private static async Task<IResult> GetMyProxyBid(string auctionId, ClaimsPrincipal user, IBidRepository repository)
    {
        var bidder = user.Identity?.Name;
        if (string.IsNullOrWhiteSpace(bidder)) return Results.Unauthorized();

        var proxy = await repository.GetUserProxyBidAsync(auctionId, bidder);
        return Results.Ok(proxy);
    }

    private static async Task<IResult> GetMyBids(ClaimsPrincipal user, IBidRepository repository)
    {
        var bidder = user.Identity?.Name;
        if (string.IsNullOrWhiteSpace(bidder)) return Results.Unauthorized();

        var bids = await repository.GetBidsByUserAsync(bidder);
        return Results.Ok(bids);
    }

    private static async Task<IResult> GetSuspiciousBids(IBidRepository repository)
    {
        var bids = await repository.GetSuspiciousBidsAsync();
        return Results.Ok(bids);
    }

    private static async Task<IResult> GetBidsForAuction(string auctionId, IBidRepository repository)
    {
        var bids = await repository.GetBidsForAuctionAsync(auctionId);
        return Results.Ok(bids);
    }

    private static async Task PublishOutcomeEventsAsync(BidSubmissionOutcome outcome, IBidEventDispatcher dispatcher)
    {
        foreach (var bid in outcome.GeneratedBids)
        {
            await dispatcher.PublishAsync(bid.Adapt<BidPlaced>(), "bid-placed");
        }

        if (outcome.WasExtended && outcome.UpdatedAuction != null)
        {
            await dispatcher.PublishAsync(new AuctionExtended
            {
                AuctionId = outcome.UpdatedAuction.Id,
                NewAuctionEnd = outcome.UpdatedAuction.AuctionEnd,
                ExtendedBySeconds = outcome.ExtendedBySeconds,
                ExtensionCount = outcome.UpdatedAuction.ExtensionCount
            }, "auction-extended");
        }

        if (!string.IsNullOrWhiteSpace(outcome.OutbidUser) && outcome.OutbidNewHighBid.HasValue)
        {
            await dispatcher.PublishAsync(new OutbidAlert
            {
                AuctionId = outcome.UpdatedAuction?.Id ?? outcome.PrimaryBid?.AuctionId ?? "",
                VehicleTitle = outcome.UpdatedAuction?.Id ?? "Auction Vehicle",
                OutbidUser = outcome.OutbidUser,
                NewHighBid = outcome.OutbidNewHighBid.Value,
                NewHighBidder = outcome.OutbidNewHighBidder ?? "Another bidder"
            }, "outbid-alert");
        }
    }
}
