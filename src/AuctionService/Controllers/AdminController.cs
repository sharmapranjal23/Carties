using System.Text;
using AuctionService.Data;
using AuctionService.DTOs;
using AuctionService.Entities;
using AuctionService.Services;
using Contracts;
using Mapster;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AdminController(AuctionDbContext context, IAuctionEventDispatcher dispatcher) : ControllerBase
{
    public record ModerateListingRequest(string ApprovalStatus, bool? IsFeatured, string? ModerationNotes);
    public record CreateReportRequest(string AuctionId, string Reason, string? Details);
    public record ResolveReportRequest(string Status);

    [Authorize(Roles = "Admin")]
    [HttpGet("overview")]
    public async Task<IActionResult> GetOverview()
    {
        var auctions = await context.Auctions.Include(a => a.Item).AsNoTracking().ToListAsync();
        var payments = await context.PaymentRecords.AsNoTracking().ToListAsync();
        var openReports = await context.AuctionReports.CountAsync(r => r.Status == "Open");

        long totalSoldValueInr = auctions.Where(a => a.Status == Status.Finished && a.SoldAmount.HasValue).Sum(a => (long)a.SoldAmount!.Value);
        long activeVolumeInr = auctions.Where(a => a.Status == Status.Live).Sum(a => (long)(a.CurrentHighBid ?? a.ReservePrice));
        long platformRevenueInr = payments.Where(p => p.Status == "Paid").Sum(p => p.PlatformFeeInr + p.GstInr);

        var byFuel = auctions.GroupBy(a => a.Item.FuelType)
            .Select(g => new { Name = g.Key, Count = g.Count(), ValueInr = g.Sum(x => (long)(x.SoldAmount ?? x.CurrentHighBid ?? x.ReservePrice)) })
            .ToList();

        var byCity = auctions.GroupBy(a => a.Item.City)
            .Select(g => new { City = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .ToList();

        return Ok(new
        {
            TotalListings = auctions.Count,
            ActiveAuctions = auctions.Count(a => a.Status == Status.Live),
            CompletedAuctions = auctions.Count(a => a.Status == Status.Finished),
            UpcomingAuctions = auctions.Count(a => a.Status == Status.Upcoming),
            PendingApprovals = auctions.Count(a => a.ApprovalStatus == "Pending"),
            TotalAuctionValueInr = totalSoldValueInr + activeVolumeInr,
            CompletedSalesValueInr = totalSoldValueInr,
            EstimatedPlatformRevenueInr = platformRevenueInr,
            OpenReports = openReports,
            TotalPayments = payments.Count(p => p.Status == "Paid"),
            ByFuel = byFuel,
            ByCity = byCity
        });
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("listings")]
    public async Task<IActionResult> GetAllListingsForAdmin()
    {
        var list = await context.Auctions
            .AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .ProjectToType<AuctionDto>()
            .ToListAsync();

        return Ok(list);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("listings/{id}/moderate")]
    public async Task<IActionResult> ModerateListing(string id, ModerateListingRequest request)
    {
        var auction = await context.Auctions.Include(a => a.Item).FirstOrDefaultAsync(a => a.Id == id);
        if (auction == null) return NotFound();

        auction.ApprovalStatus = request.ApprovalStatus;
        if (request.IsFeatured.HasValue) auction.IsFeatured = request.IsFeatured.Value;
        auction.ModerationNotes = request.ModerationNotes;
        auction.UpdatedAt = DateTime.UtcNow;

        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = User.Identity?.Name ?? "admin",
            Action = $"Listing{request.ApprovalStatus}",
            EntityType = "Auction",
            EntityId = id,
            Details = request.ModerationNotes ?? $"Approval set to {request.ApprovalStatus}"
        });

        var updatedEvent = auction.Item.Adapt<AuctionUpdated>();
        updatedEvent.ApprovalStatus = auction.ApprovalStatus;
        updatedEvent.IsFeatured = auction.IsFeatured;
        await dispatcher.SaveAndPublishAsync(updatedEvent, "auction-updated");

        return Ok(auction.Adapt<AuctionDto>());
    }

    [Authorize]
    [HttpPost("/api/reports")]
    public async Task<IActionResult> ReportListing(CreateReportRequest request)
    {
        var reporter = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(reporter)) return Unauthorized();

        var exists = await context.Auctions.AnyAsync(a => a.Id == request.AuctionId);
        if (!exists) return NotFound();

        var report = new AuctionReport
        {
            AuctionId = request.AuctionId,
            ReportedBy = reporter,
            Reason = request.Reason,
            Details = request.Details
        };

        context.AuctionReports.Add(report);
        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = reporter,
            Action = "ListingReported",
            EntityType = "Auction",
            EntityId = request.AuctionId,
            Details = request.Reason
        });
        await context.SaveChangesAsync();

        return Ok(report);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("reports")]
    public async Task<IActionResult> GetReports()
    {
        var reports = await context.AuctionReports
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync();
        return Ok(reports);
    }

    [Authorize(Roles = "Admin")]
    [HttpPut("reports/{id}")]
    public async Task<IActionResult> ResolveReport(string id, ResolveReportRequest request)
    {
        var report = await context.AuctionReports.FindAsync(id);
        if (report == null) return NotFound();

        report.Status = request.Status;
        report.ReviewedBy = User.Identity?.Name ?? "admin";
        report.ReviewedAt = DateTime.UtcNow;

        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = report.ReviewedBy,
            Action = "ReportResolved",
            EntityType = "AuctionReport",
            EntityId = id,
            Details = $"Marked as {request.Status}"
        });
        await context.SaveChangesAsync();

        return Ok(report);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("audit-logs")]
    public async Task<IActionResult> GetAuditLogs([FromQuery] int limit = 100)
    {
        var logs = await context.AuditLogs
            .AsNoTracking()
            .OrderByDescending(l => l.Timestamp)
            .Take(Math.Clamp(limit, 10, 500))
            .ToListAsync();
        return Ok(logs);
    }

    [Authorize(Roles = "Admin")]
    [HttpGet("export/csv")]
    public async Task<IActionResult> ExportAuctionsCsv()
    {
        var auctions = await context.Auctions.Include(a => a.Item).AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .ToListAsync();

        var sb = new StringBuilder();
        sb.AppendLine("Id,Make,Model,Year,City,Seller,Status,ApprovalStatus,ReservePriceInr,CurrentHighBidInr,SoldAmountInr,Winner,IsDemoListing,AuctionEndUtc");
        foreach (var a in auctions)
        {
            sb.AppendLine($"{Csv(a.Id)},{Csv(a.Item.Make)},{Csv(a.Item.Model)},{a.Item.Year},{Csv(a.Item.City)},{Csv(a.Seller)},{a.Status},{a.ApprovalStatus},{a.ReservePrice},{a.CurrentHighBid ?? 0},{a.SoldAmount ?? 0},{Csv(a.Winner ?? "")},{a.IsDemoListing},{a.AuctionEnd:o}");
        }

        return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"apexbid-auctions-{DateTime.UtcNow:yyyyMMdd}.csv");
    }

    private static string Csv(string v) => $"\"{v.Replace("\"", "\"\"")}\"";
}
