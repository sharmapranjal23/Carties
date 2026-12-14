using AuctionService.Data;
using AuctionService.DTOs;
using AuctionService.Entities;
using Mapster;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DashboardController(AuctionDbContext context) : ControllerBase
{
    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary()
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var myListings = await context.Auctions
            .AsNoTracking()
            .Where(a => a.Seller == username)
            .OrderByDescending(a => a.CreatedAt)
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        var wonAuctions = await context.Auctions
            .AsNoTracking()
            .Where(a => a.Winner == username)
            .OrderByDescending(a => a.AuctionEnd)
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        var watchlistIds = await context.WatchlistItems
            .AsNoTracking()
            .Where(w => w.Username == username)
            .Select(w => w.AuctionId)
            .ToListAsync();

        var watchlist = await context.Auctions
            .AsNoTracking()
            .Where(a => watchlistIds.Contains(a.Id))
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        var viewedIds = await context.RecentlyViewedItems
            .AsNoTracking()
            .Where(v => v.Username == username)
            .OrderByDescending(v => v.ViewedAt)
            .Take(6)
            .Select(v => v.AuctionId)
            .ToListAsync();

        var recentlyViewed = await context.Auctions
            .AsNoTracking()
            .Where(a => viewedIds.Contains(a.Id))
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        var payments = await context.PaymentRecords
            .AsNoTracking()
            .Where(p => p.Username == username)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        long totalSpendInr = payments.Where(p => p.Status == "Paid").Sum(p => p.AmountInr);

        return Ok(new
        {
            Username = username,
            MyListings = myListings,
            WonAuctions = wonAuctions,
            Watchlist = watchlist,
            RecentlyViewed = recentlyViewed,
            Payments = payments,
            Stats = new
            {
                TotalListings = myListings.Count,
                LiveListings = myListings.Count(a => a.Status == nameof(Status.Live)),
                WonCount = wonAuctions.Count,
                WatchlistCount = watchlist.Count,
                TotalSpendInr = totalSpendInr
            }
        });
    }
}
