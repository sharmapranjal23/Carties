using AuctionService.Data;
using AuctionService.Entities;
using AuctionService.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;

namespace AuctionService.Tests;

public class ValuationAndAiTests
{
    private sealed class DummyFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }

    private static AuctionDbContext CreateSqliteContext()
    {
        var opts = new DbContextOptionsBuilder<AuctionDbContext>()
            .UseSqlite("Data Source=:memory:")
            .Options;
        var ctx = new AuctionDbContext(opts);
        ctx.Database.OpenConnection();
        ctx.Database.EnsureCreated();
        ctx.Auctions.Add(new Auction
        {
            Id = "bmw-m4-test",
            Seller = "alice",
            ReservePrice = 13_800_000,
            CurrentHighBid = 13_000_000,
            Status = Status.Live,
            Item = new Item
            {
                Id = "bmw-m4-test",
                Make = "BMW",
                Model = "M4",
                Color = "Green",
                Description = "BMW M4 Competition",
                Year = 2023,
                Mileage = 8000,
                Horsepower = 510,
                FuelType = "Petrol",
                City = "Mumbai",
                ImageUrl = "https://example.com/m4.jpg"
            }
        });
        ctx.Auctions.Add(new Auction
        {
            Id = "thar-test",
            Seller = "bob",
            ReservePrice = 1_480_000,
            CurrentHighBid = 1_420_000,
            Status = Status.Live,
            Item = new Item
            {
                Id = "thar-test",
                Make = "Mahindra",
                Model = "Thar",
                Color = "Black",
                Description = "Mahindra Thar 4WD",
                Year = 2024,
                Mileage = 9400,
                Horsepower = 130,
                FuelType = "Diesel",
                City = "Pune",
                ImageUrl = "https://example.com/thar.jpg"
            }
        });
        ctx.SaveChanges();
        return ctx;
    }

    [Fact]
    public async Task EstimateVehicleValue_ReturnsBoundedInrRange()
    {
        using var ctx = CreateSqliteContext();
        var cfg = new ConfigurationBuilder().Build();
        var svc = new ValuationAndAiService(ctx, cfg, new DummyFactory(), NullLogger<ValuationAndAiService>.Instance);

        var res = await svc.EstimateVehicleValueAsync(new PriceEstimateRequest(
            "BMW", "M4", 2023, 8000, "Concours (A+)", "Petrol", "Mumbai"));

        Assert.True(res.EstimatedMinInr < res.EstimatedFairValueInr);
        Assert.True(res.EstimatedFairValueInr < res.EstimatedMaxInr);
        Assert.NotEmpty(res.SupportingFactors);
    }

    [Fact]
    public async Task AskAssistant_BudgetUnder30Lakh_FindsTharWithoutApiKey()
    {
        using var ctx = CreateSqliteContext();
        var cfg = new ConfigurationBuilder().Build();
        var svc = new ValuationAndAiService(ctx, cfg, new DummyFactory(), NullLogger<ValuationAndAiService>.Instance);

        var res = await svc.AskAssistantAsync(new AssistantQueryRequest("Which car is suitable under Rs. 30 lakh?"));

        Assert.Contains("Thar", res.Answer);
        Assert.Equal("APEXBID Live Inventory Engine", res.ProviderMode);
    }
}
