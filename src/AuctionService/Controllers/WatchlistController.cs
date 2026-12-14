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
public class WatchlistController(AuctionDbContext context) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetMyWatchlist()
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var auctionIds = await context.WatchlistItems
            .AsNoTracking()
            .Where(w => w.Username == username)
            .OrderByDescending(w => w.AddedAt)
            .Select(w => w.AuctionId)
            .ToListAsync();

        var auctions = await context.Auctions
            .AsNoTracking()
            .Where(a => auctionIds.Contains(a.Id))
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        return Ok(auctions);
    }

    [HttpGet("ids")]
    public async Task<IActionResult> GetMyWatchlistIds()
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var ids = await context.WatchlistItems
            .AsNoTracking()
            .Where(w => w.Username == username)
            .Select(w => w.AuctionId)
            .ToListAsync();

        return Ok(ids);
    }

    [HttpPost("{auctionId}")]
    public async Task<IActionResult> AddToWatchlist(string auctionId)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var existsAuction = await context.Auctions.AnyAsync(a => a.Id == auctionId);
        if (!existsAuction) return NotFound();

        var already = await context.WatchlistItems
            .AnyAsync(w => w.Username == username && w.AuctionId == auctionId);

        if (!already)
        {
            context.WatchlistItems.Add(new WatchlistItem
            {
                Username = username,
                AuctionId = auctionId
            });
            await context.SaveChangesAsync();
        }

        return Ok(new { added = true, auctionId });
    }

    [HttpDelete("{auctionId}")]
    public async Task<IActionResult> RemoveFromWatchlist(string auctionId)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var item = await context.WatchlistItems
            .FirstOrDefaultAsync(w => w.Username == username && w.AuctionId == auctionId);

        if (item != null)
        {
            context.WatchlistItems.Remove(item);
            await context.SaveChangesAsync();
        }

        return Ok(new { removed = true, auctionId });
    }
}
