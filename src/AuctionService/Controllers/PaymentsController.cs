using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using AuctionService.Data;
using AuctionService.Entities;
using AuctionService.Services;
using Contracts;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PaymentsController(
    AuctionDbContext context,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    IAuctionEventDispatcher dispatcher) : ControllerBase
{
    public record CreateOrderRequest(string AuctionId, string PaymentType = "SecurityDeposit");
    public record VerifyPaymentRequest(string PaymentId, string? RazorpayOrderId, string? RazorpayPaymentId, string? RazorpaySignature);

    [HttpGet]
    public async Task<IActionResult> GetMyPayments()
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var payments = await context.PaymentRecords
            .AsNoTracking()
            .Where(p => p.Username == username)
            .OrderByDescending(p => p.CreatedAt)
            .ToListAsync();

        return Ok(payments);
    }

    [HttpGet("deposit-status/{auctionId}")]
    public async Task<IActionResult> GetDepositStatus(string auctionId)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var paidDeposit = await context.PaymentRecords
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Username == username && p.AuctionId == auctionId && p.PaymentType == "SecurityDeposit" && p.Status == "Paid");

        return Ok(new
        {
            hasPaidDeposit = paidDeposit != null,
            payment = paidDeposit
        });
    }

    [HttpPost("create-order")]
    public async Task<IActionResult> CreateOrder(CreateOrderRequest request)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var auction = await context.Auctions.Include(a => a.Item).FirstOrDefaultAsync(a => a.Id == request.AuctionId);
        if (auction == null) return NotFound("Auction not found");

        long baseAmountInr = request.PaymentType == "FinalSettlement"
            ? (auction.SoldAmount ?? auction.CurrentHighBid ?? auction.ReservePrice)
            : Math.Clamp((long)Math.Round((auction.ReservePrice > 0 ? auction.ReservePrice : 2_500_000) * 0.01), 25_000, 250_000);

        long platformFeeInr = request.PaymentType == "FinalSettlement"
            ? (long)Math.Round(baseAmountInr * 0.025)
            : 0;
        long gstInr = (long)Math.Round(platformFeeInr * 0.18);
        long totalInr = baseAmountInr + platformFeeInr + gstInr;

        var keyId = Environment.GetEnvironmentVariable("RAZORPAY_KEY_ID") ?? config["Razorpay:KeyId"];
        var keySecret = Environment.GetEnvironmentVariable("RAZORPAY_KEY_SECRET") ?? config["Razorpay:KeySecret"];

        string provider = "LocalSimulation";
        string orderId = $"sim_order_{Guid.NewGuid():N}"[..24];

        if (!string.IsNullOrWhiteSpace(keyId) && !string.IsNullOrWhiteSpace(keySecret) && !keyId.StartsWith("rzp_test_demo", StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                var client = httpClientFactory.CreateClient();
                var authBytes = Encoding.ASCII.GetBytes($"{keyId}:{keySecret}");
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Basic", Convert.ToBase64String(authBytes));

                var resp = await client.PostAsJsonAsync("https://api.razorpay.com/v1/orders", new
                {
                    amount = totalInr * 100, // paise
                    currency = "INR",
                    receipt = $"apex_{auction.Id[..Math.Min(12, auction.Id.Length)]}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}"
                });

                if (resp.IsSuccessStatusCode)
                {
                    using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync());
                    orderId = doc.RootElement.GetProperty("id").GetString() ?? orderId;
                    provider = "RazorpayTest";
                }
            }
            catch
            {
                // Fall back cleanly to local sandbox simulation when Razorpay API is unreachable
            }
        }

        var record = new PaymentRecord
        {
            AuctionId = auction.Id,
            Username = username,
            PaymentType = request.PaymentType,
            AmountInr = totalInr,
            PlatformFeeInr = platformFeeInr,
            GstInr = gstInr,
            Currency = "INR",
            Status = "Created",
            Provider = provider,
            RazorpayOrderId = orderId
        };

        context.PaymentRecords.Add(record);
        await context.SaveChangesAsync();

        return Ok(new
        {
            record.Id,
            record.AuctionId,
            Vehicle = $"{auction.Item.Year} {auction.Item.Make} {auction.Item.Model}",
            record.PaymentType,
            BaseAmountInr = baseAmountInr,
            record.PlatformFeeInr,
            record.GstInr,
            TotalAmountInr = totalInr,
            record.Currency,
            record.Provider,
            OrderId = orderId,
            RazorpayKeyId = string.IsNullOrWhiteSpace(keyId) ? "rzp_test_sandbox_simulation" : keyId,
            IsLocalSimulation = provider == "LocalSimulation"
        });
    }

    [HttpPost("verify")]
    public async Task<IActionResult> VerifyPayment(VerifyPaymentRequest request)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var record = await context.PaymentRecords.FirstOrDefaultAsync(p => p.Id == request.PaymentId && p.Username == username);
        if (record == null) return NotFound();

        if (record.Provider == "RazorpayTest")
        {
            var keySecret = Environment.GetEnvironmentVariable("RAZORPAY_KEY_SECRET") ?? config["Razorpay:KeySecret"];
            if (!string.IsNullOrWhiteSpace(keySecret) && !string.IsNullOrWhiteSpace(request.RazorpaySignature))
            {
                var payload = $"{request.RazorpayOrderId}|{request.RazorpayPaymentId}";
                using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(keySecret));
                var expected = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes(payload))).ToLowerInvariant();
                if (!string.Equals(expected, request.RazorpaySignature, StringComparison.OrdinalIgnoreCase))
                {
                    record.Status = "Failed";
                    await context.SaveChangesAsync();
                    return BadRequest("Invalid Razorpay payment signature.");
                }
            }
        }

        record.Status = "Paid";
        record.RazorpayPaymentId = request.RazorpayPaymentId ?? $"sim_pay_{Guid.NewGuid():N}"[..22];
        record.InvoiceNumber = $"APEX-{DateTime.UtcNow:yyyyMMdd}-{record.Id[..6].ToUpperInvariant()}";
        record.PaidAt = DateTime.UtcNow;

        context.AuditLogs.Add(new AuditLogEntry
        {
            Actor = username,
            Action = "PaymentVerified",
            EntityType = "PaymentRecord",
            EntityId = record.Id,
            Details = $"{record.PaymentType} ₹{record.AmountInr:N0} ({record.Provider}) for {record.AuctionId}"
        });

        await dispatcher.SaveAndPublishAsync(new PaymentCompleted
        {
            PaymentId = record.Id,
            AuctionId = record.AuctionId,
            Username = username,
            PaymentType = record.PaymentType,
            AmountInr = record.AmountInr,
            Status = record.Status
        }, "payment-completed");

        return Ok(record);
    }

    [HttpGet("{id}/invoice")]
    public async Task<IActionResult> GetInvoice(string id)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var record = await context.PaymentRecords.AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id && (p.Username == username || User.IsInRole("Admin")));
        if (record == null) return NotFound();

        var auction = await context.Auctions.Include(a => a.Item).AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == record.AuctionId);

        return Ok(new
        {
            InvoiceNumber = record.InvoiceNumber ?? $"APEX-DRAFT-{record.Id[..6].ToUpperInvariant()}",
            IssuedAtUtc = record.PaidAt ?? record.CreatedAt,
            SellerPlatform = "APEXBID Automotive Auctions India Pvt. Ltd. (Sandbox)",
            Gstin = "27AABCA9999K1Z5 (Demo)",
            BuyerUsername = record.Username,
            AuctionId = record.AuctionId,
            Vehicle = auction != null ? $"{auction.Item.Year} {auction.Item.Make} {auction.Item.Model} {auction.Item.Variant}".Trim() : record.AuctionId,
            RegistrationNumber = auction?.Item.RegistrationNumber ?? "N/A",
            record.PaymentType,
            BaseAmountInr = record.AmountInr - record.PlatformFeeInr - record.GstInr,
            record.PlatformFeeInr,
            record.GstInr,
            TotalAmountInr = record.AmountInr,
            record.Currency,
            record.Status,
            record.Provider,
            TransactionRef = record.RazorpayPaymentId ?? record.RazorpayOrderId
        });
    }
}
