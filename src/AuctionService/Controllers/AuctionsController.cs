using System.Globalization;
using AuctionService.Data;
using AuctionService.DTOs;
using AuctionService.Entities;
using AuctionService.Services;
using Contracts;
using FluentValidation;
using Mapster;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuctionsController(
    AuctionDbContext context,
    IAuctionEventDispatcher dispatcher,
    IValidator<CreateAuctionDto> createValidator,
    IWebHostEnvironment env) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<List<AuctionDto>>> GetAuctions(string? date, bool includeUnapproved = false)
    {
        var query = context.Auctions.AsNoTracking().AsQueryable();

        if (!includeUnapproved)
        {
            query = query.Where(x => x.ApprovalStatus == "Approved");
        }

        if (!string.IsNullOrEmpty(date))
        {
            if (!DateTime.TryParse(date, CultureInfo.InvariantCulture,
                    DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var parsedDate))
            {
                return BadRequest("Invalid date");
            }

            query = query.Where(x => x.UpdatedAt > parsedDate);
        }

        var auctions = await query
            .OrderBy(x => x.Item.Make)
            .ThenBy(x => x.Item.Model)
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        return auctions;
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<AuctionDto>> GetAuction(string id)
    {
        var auction = await context.Auctions
            .AsNoTracking()
            .ProjectToType<AuctionDto>()
            .FirstOrDefaultAsync(x => x.Id == id);

        if (auction == null) return NotFound();

        return auction;
    }

    [HttpGet("meta/brands")]
    public async Task<IActionResult> GetBrandStats()
    {
        var brands = await context.Auctions
            .AsNoTracking()
            .Where(a => a.ApprovalStatus == "Approved")
            .GroupBy(a => a.Item.Make)
            .Select(g => new
            {
                Make = g.Key,
                Count = g.Count(),
                LiveCount = g.Count(a => a.Status == Status.Live)
            })
            .OrderByDescending(x => x.Count)
            .ToListAsync();

        return Ok(brands);
    }

    [HttpPost("{id}/view")]
    public async Task<IActionResult> RecordView(string id)
    {
        var auction = await context.Auctions.FindAsync(id);
        if (auction == null) return NotFound();

        auction.ViewCount++;
        var username = User.Identity?.Name;
        if (!string.IsNullOrWhiteSpace(username))
        {
            var existing = await context.RecentlyViewedItems
                .FirstOrDefaultAsync(x => x.Username == username && x.AuctionId == id);
            if (existing == null)
            {
                context.RecentlyViewedItems.Add(new RecentlyViewedItem
                {
                    Username = username,
                    AuctionId = id,
                    ViewedAt = DateTime.UtcNow
                });
            }
            else
            {
                existing.ViewedAt = DateTime.UtcNow;
            }
        }

        await context.SaveChangesAsync();
        return Ok(new { auction.ViewCount });
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<AuctionDto>> CreateAuction(CreateAuctionDto createAuctionDto)
    {
        var validation = await createValidator.ValidateAsync(createAuctionDto);
        if (!validation.IsValid)
        {
            return ValidationProblem(new ValidationProblemDetails(validation.ToDictionary()));
        }

        var seller = User.Identity?.Name ?? throw new UnauthorizedAccessException("User has not been authenticated");
        var auction = createAuctionDto.Adapt<Auction>();
        auction.Seller = seller;
        auction.ApprovalStatus = "Approved";
        auction.IsDemoListing = false;

        context.Auctions.Add(auction);
        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = seller,
            Action = "AuctionCreated",
            EntityType = "Auction",
            EntityId = auction.Id,
            Details = $"Created {auction.Item.Year} {auction.Item.Make} {auction.Item.Model} in {auction.Item.City}"
        });

        var newAuction = auction.Adapt<AuctionDto>();
        await dispatcher.SaveAndPublishAsync(newAuction.Adapt<AuctionCreated>(), "auction-created");

        return CreatedAtAction(nameof(GetAuction), new { id = auction.Id }, newAuction);
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateAuction(string id, UpdateAuctionDto updateAuctionDto)
    {
        var auction = await context.Auctions
            .Include(x => x.Item)
            .FirstOrDefaultAsync(x => x.Id == id);

        if (auction == null) return NotFound();
        if (auction.CurrentHighBid > 0) return BadRequest("Cannot update an auction that has bids");
        if (auction.Seller != User.Identity?.Name && !User.IsInRole("Admin")) return Forbid();

        auction.UpdatedAt = DateTime.UtcNow;
        updateAuctionDto.Adapt(auction.Item);

        var updatedEvent = auction.Item.Adapt<AuctionUpdated>();
        await dispatcher.SaveAndPublishAsync(updatedEvent, "auction-updated");

        return NoContent();
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteAuction(string id)
    {
        var auction = await context.Auctions.FindAsync(id);
        if (auction == null) return NotFound();
        if (auction.CurrentHighBid > 0 && !User.IsInRole("Admin"))
            return BadRequest("Cannot delete auction that has active bids");
        if (auction.Seller != User.Identity?.Name && !User.IsInRole("Admin")) return Forbid();

        context.Auctions.Remove(auction);
        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = User.Identity?.Name ?? "unknown",
            Action = "AuctionDeleted",
            EntityType = "Auction",
            EntityId = id,
            Details = "Listing removed"
        });

        await dispatcher.SaveAndPublishAsync(new AuctionDeleted { Id = id }, "auction-deleted");

        return NoContent();
    }

    [Authorize]
    [HttpPost("uploads")]
    [RequestSizeLimit(10 * 1024 * 1024)]
    public async Task<IActionResult> UploadMedia([FromForm] IFormFile file)
    {
        if (file == null || file.Length == 0) return BadRequest("No file uploaded.");
        if (file.Length > 10 * 1024 * 1024) return BadRequest("File exceeds 10 MB limit.");

        var allowedExts = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { ".jpg", ".jpeg", ".png", ".webp", ".pdf" };
        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !allowedExts.Contains(ext))
        {
            return BadRequest("Only JPG, PNG, WEBP, and PDF files are permitted.");
        }

        var uploadsRoot = Path.Combine(env.ContentRootPath, "wwwroot", "uploads");
        Directory.CreateDirectory(uploadsRoot);

        var safeName = $"{Guid.NewGuid():N}{ext.ToLowerInvariant()}";
        var fullPath = Path.Combine(uploadsRoot, safeName);

        await using var stream = System.IO.File.Create(fullPath);
        await file.CopyToAsync(stream);

        var relativeUrl = $"/uploads/{safeName}";
        return Ok(new { url = relativeUrl, fileName = file.FileName, size = file.Length });
    }

    [Authorize]
    [HttpPost("test")]
    public ActionResult<string> AuthTest()
    {
        var name = User.Identity?.Name;
        return Ok($"{name} has been authenticated");
    }
}
