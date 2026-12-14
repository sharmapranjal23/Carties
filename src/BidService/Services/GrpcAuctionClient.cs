using System.Globalization;
using System.Net.Http.Json;
using BidService.Models;
using Grpc.Core;
using Grpc.Net.Client;
using GrpcAuctionService;

namespace BidService.Services;

public class GrpcAuctionClient(IConfiguration config, IHttpClientFactory httpClientFactory, ILogger<GrpcAuctionClient> logger)
{
    private record AuctionHttpFallbackDto(string Id, DateTime AuctionEnd, DateTime? StartsAt, string Seller, int ReservePrice, int MinBidIncrement, int ExtensionCount, string Status);

    public Auction? GetAuction(string auctionId)
    {
        var grpcUrl = config["GrpcAuctionServiceUrl"];
        if (!string.IsNullOrWhiteSpace(grpcUrl))
        {
            try
            {
                using var channel = GrpcChannel.ForAddress(grpcUrl);
                var client = new GrpcAuction.GrpcAuctionClient(channel);
                var reply = client.GetAuction(new GetAuctionRequest { AuctionId = auctionId });

                return new Auction
                {
                    Id = reply.Auction.Id,
                    AuctionEnd = DateTime.Parse(reply.Auction.AuctionEnd, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind),
                    Seller = reply.Auction.Seller,
                    ReservePrice = reply.Auction.ReservePrice,
                    MinBidIncrement = reply.Auction.ReservePrice >= 10_000_000 ? 50_000 : (reply.Auction.ReservePrice >= 2_500_000 ? 25_000 : 10_000),
                    Finished = reply.Auction.Finished,
                };
            }
            catch (RpcException e) when (e.StatusCode == StatusCode.NotFound)
            {
                return null;
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "gRPC lookup failed for {AuctionId}, attempting HTTP fallback", auctionId);
            }
        }

        var httpUrl = config["ServiceUrls:AuctionService"];
        if (string.IsNullOrWhiteSpace(httpUrl)) return null;

        try
        {
            var http = httpClientFactory.CreateClient("InternalRelay");
            var dto = http.GetFromJsonAsync<AuctionHttpFallbackDto>($"{httpUrl.TrimEnd('/')}/api/auctions/{auctionId}")
                .GetAwaiter().GetResult();
            if (dto == null) return null;

            return new Auction
            {
                Id = dto.Id,
                AuctionEnd = DateTime.SpecifyKind(dto.AuctionEnd, DateTimeKind.Utc),
                StartsAt = dto.StartsAt.HasValue ? DateTime.SpecifyKind(dto.StartsAt.Value, DateTimeKind.Utc) : null,
                Seller = dto.Seller,
                ReservePrice = dto.ReservePrice,
                MinBidIncrement = dto.MinBidIncrement > 0 ? dto.MinBidIncrement : 10000,
                ExtensionCount = dto.ExtensionCount,
                Finished = dto.Status is not ("Live" or "Upcoming")
            };
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "HTTP fallback lookup failed for {AuctionId}", auctionId);
            return null;
        }
    }
}
