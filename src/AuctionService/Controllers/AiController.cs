using AuctionService.Data;
using AuctionService.DTOs;
using AuctionService.Entities;
using AuctionService.Services;
using Mapster;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AiController(
    ValuationAndAiService aiService,
    AuctionDbContext context) : ControllerBase
{
    [HttpPost("estimate-price")]
    public async Task<IActionResult> EstimatePrice([FromBody] PriceEstimateRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Make) || string.IsNullOrWhiteSpace(request.Model))
        {
            return BadRequest("Make and Model are required for valuation.");
        }

        var result = await aiService.EstimateVehicleValueAsync(request, ct);
        return Ok(result);
    }

    [HttpPost("assistant")]
    public async Task<IActionResult> AskAssistant([FromBody] AssistantQueryRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Question))
        {
            return BadRequest("Question cannot be empty.");
        }

        var result = await aiService.AskAssistantAsync(request, ct);
        return Ok(result);
    }

    [HttpGet("recommendations")]
    public async Task<IActionResult> GetRecommendations([FromQuery] string? auctionId, [FromQuery] long? budgetInr, CancellationToken ct)
    {
        var username = User.Identity?.Name;
        var allLive = await context.Auctions
            .Include(a => a.Item)
            .AsNoTracking()
            .Where(a => a.ApprovalStatus == "Approved" && a.Status == Status.Live && a.Id != auctionId)
            .ToListAsync(ct);

        var preferredMakes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        var preferredBodies = new HashSet<string>(StringComparer.OrdinalIgnoreCase);

        if (!string.IsNullOrWhiteSpace(auctionId))
        {
            var current = await context.Auctions.Include(a => a.Item).AsNoTracking()
                .FirstOrDefaultAsync(a => a.Id == auctionId, ct);
            if (current != null)
            {
                preferredMakes.Add(current.Item.Make);
                preferredBodies.Add(current.Item.BodyType);
            }
        }

        if (!string.IsNullOrWhiteSpace(username))
        {
            var watchedIds = await context.WatchlistItems.AsNoTracking()
                .Where(w => w.Username == username)
                .Select(w => w.AuctionId)
                .ToListAsync(ct);
            var viewedIds = await context.RecentlyViewedItems.AsNoTracking()
                .Where(v => v.Username == username)
                .OrderByDescending(v => v.ViewedAt)
                .Take(6)
                .Select(v => v.AuctionId)
                .ToListAsync(ct);

            var interactedIds = watchedIds.Concat(viewedIds).Distinct().ToList();
            var interacted = await context.Auctions.Include(a => a.Item).AsNoTracking()
                .Where(a => interactedIds.Contains(a.Id))
                .ToListAsync(ct);

            foreach (var item in interacted)
            {
                preferredMakes.Add(item.Item.Make);
                preferredBodies.Add(item.Item.BodyType);
            }
        }

        var scored = allLive
            .Where(a => !budgetInr.HasValue || (a.CurrentHighBid ?? a.ReservePrice) <= budgetInr.Value)
            .Select(a =>
            {
                int score = 0;
                if (preferredMakes.Contains(a.Item.Make)) score += 3;
                if (preferredBodies.Contains(a.Item.BodyType)) score += 2;
                if (a.IsFeatured) score += 1;
                return new { Auction = a, Score = score };
            })
            .OrderByDescending(x => x.Score)
            .ThenByDescending(x => x.Auction.ViewCount)
            .Take(6)
            .Select(x => x.Auction.Adapt<AuctionDto>())
            .ToList();

        return Ok(new
        {
            Basis = preferredMakes.Count > 0 ? "Personalized from watchlist, views & body segment" : "Curated high-demand live vehicles",
            Items = scored
        });
    }

    [HttpGet("bid-insights/{auctionId}")]
    public async Task<IActionResult> GetBidInsights(string auctionId, CancellationToken ct)
    {
        var auction = await context.Auctions.Include(a => a.Item).AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == auctionId, ct);
        if (auction == null) return NotFound();

        var comparables = await context.Auctions.Include(a => a.Item).AsNoTracking()
            .Where(a => a.Id != auctionId && (a.Item.Make == auction.Item.Make || a.Item.BodyType == auction.Item.BodyType))
            .OrderByDescending(a => a.Status == Status.Finished)
            .Take(5)
            .Select(a => new
            {
                a.Id,
                Vehicle = $"{a.Item.Year} {a.Item.Make} {a.Item.Model}",
                a.Item.Mileage,
                a.Item.City,
                Status = a.Status.ToString(),
                PriceInr = a.SoldAmount ?? a.CurrentHighBid ?? a.ReservePrice
            })
            .ToListAsync(ct);

        var valuation = await aiService.EstimateVehicleValueAsync(new PriceEstimateRequest(
            auction.Item.Make,
            auction.Item.Model,
            auction.Item.Year,
            auction.Item.Mileage,
            auction.Item.ConditionGrade,
            auction.Item.FuelType,
            auction.Item.City), ct);

        long activeBenchmark = auction.CurrentHighBid ?? auction.ReservePrice;
        string positioning = activeBenchmark == 0
            ? "No active bids yet — opening reserve not yet tested."
            : activeBenchmark < valuation.EstimatedMinInr
                ? "Currently below comparable Indian market range."
                : activeBenchmark <= valuation.EstimatedMaxInr
                    ? "Tracking within comparable Indian collector market range."
                    : "Bidding has exceeded standard comparable range due to high demand.";

        return Ok(new
        {
            AuctionId = auctionId,
            Positioning = positioning,
            EstimatedMinInr = valuation.EstimatedMinInr,
            EstimatedFairValueInr = valuation.EstimatedFairValueInr,
            EstimatedMaxInr = valuation.EstimatedMaxInr,
            Methodology = valuation.Methodology,
            SupportingFactors = valuation.SupportingFactors,
            ComparableAuctions = comparables
        });
    }
}
