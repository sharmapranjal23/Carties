using System.Net.Http.Json;
using System.Text.Json;
using AuctionService.Data;
using AuctionService.Entities;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Services;

public record PriceEstimateRequest(
    string Make,
    string Model,
    int Year,
    int Mileage,
    string ConditionGrade,
    string FuelType,
    string? City = null);

public record PriceEstimateFactor(string Factor, string Impact, string Explanation);

public record PriceEstimateResponse(
    long EstimatedMinInr,
    long EstimatedFairValueInr,
    long EstimatedMaxInr,
    string Methodology,
    string Disclaimer,
    List<PriceEstimateFactor> SupportingFactors,
    List<object> ComparableVehicles);

public record AssistantQueryRequest(string Question, string? AuctionId = null, long? BudgetInr = null);

public record AssistantQueryResponse(
    string Answer,
    string ProviderMode,
    List<object> ReferencedVehicles,
    List<string> SuggestedPrompts);

public class ValuationAndAiService(
    AuctionDbContext dbContext,
    IConfiguration config,
    IHttpClientFactory httpClientFactory,
    ILogger<ValuationAndAiService> logger)
{
    public async Task<PriceEstimateResponse> EstimateVehicleValueAsync(PriceEstimateRequest request, CancellationToken ct = default)
    {
        var allAuctions = await dbContext.Auctions
            .Include(a => a.Item)
            .AsNoTracking()
            .ToListAsync(ct);

        // Match exact make+model first, then same make, then same fuel/body class
        var exactMatches = allAuctions
            .Where(a => string.Equals(a.Item.Make, request.Make, StringComparison.OrdinalIgnoreCase)
                     && a.Item.Model.Contains(request.Model, StringComparison.OrdinalIgnoreCase))
            .ToList();

        var makeMatches = exactMatches.Count > 0
            ? exactMatches
            : allAuctions.Where(a => string.Equals(a.Item.Make, request.Make, StringComparison.OrdinalIgnoreCase)).ToList();

        var comparables = makeMatches.Count > 0 ? makeMatches : allAuctions.Take(5).ToList();

        // Compute base benchmark from comparable historical sales or reserves
        var comparablePrices = comparables
            .Select(a => (double)(a.SoldAmount ?? a.CurrentHighBid ?? (a.ReservePrice > 0 ? a.ReservePrice : 3_500_000)))
            .Where(p => p > 0)
            .ToList();

        double baseValue = comparablePrices.Count > 0
            ? comparablePrices.Average()
            : InferBrandBaseInr(request.Make);

        var factors = new List<PriceEstimateFactor>();
        if (exactMatches.Count > 0)
        {
            factors.Add(new PriceEstimateFactor(
                "Direct Model Comparables",
                $"Found {exactMatches.Count} listing(s)",
                $"Anchored against live/historical {request.Make} {request.Model} valuations on APEXBID."));
        }
        else if (makeMatches.Count > 0)
        {
            factors.Add(new PriceEstimateFactor(
                "Marque Benchmark",
                $"Found {makeMatches.Count} {request.Make} listing(s)",
                $"Scaled from {request.Make} portfolio pricing in the Indian luxury market."));
        }
        else
        {
            factors.Add(new PriceEstimateFactor(
                "Segment Baseline",
                "Rule-based anchor",
                "Insufficient direct model history; using Indian luxury segment baseline."));
        }

        // Age adjustment (approx 5.5% per year delta from comparable average year)
        double avgComparableYear = comparables.Count > 0 ? comparables.Average(c => c.Item.Year) : 2022;
        int yearDelta = request.Year - (int)Math.Round(avgComparableYear);
        double yearMultiplier = Math.Clamp(1.0 + (yearDelta * 0.055), 0.55, 1.45);
        baseValue *= yearMultiplier;
        factors.Add(new PriceEstimateFactor(
            "Model Year Adjustment",
            $"{(yearDelta >= 0 ? "+" : "")}{Math.Round((yearMultiplier - 1) * 100, 1)}%",
            $"Model year {request.Year} compared against comparable baseline ({Math.Round(avgComparableYear)})."));

        // Mileage adjustment (Indian km benchmark: 10,000 km/yr expected)
        int expectedKm = Math.Max(2000, (DateTime.UtcNow.Year - request.Year + 1) * 7500);
        double mileageRatio = (request.Mileage - expectedKm) / 10000.0;
        double mileageMultiplier = Math.Clamp(1.0 - (mileageRatio * 0.025), 0.72, 1.15);
        baseValue *= mileageMultiplier;
        factors.Add(new PriceEstimateFactor(
            "Odometer & Usage",
            $"{(mileageMultiplier >= 1 ? "+" : "")}{Math.Round((mileageMultiplier - 1) * 100, 1)}%",
            $"{request.Mileage:N0} km driven vs. {expectedKm:N0} km segment benchmark."));

        // Condition grade multiplier
        double conditionMultiplier = request.ConditionGrade.ToLowerInvariant() switch
        {
            var g when g.Contains("concours") || g.Contains("a+") => 1.10,
            var g when g.Contains("excellent") || g.Contains("(a)") => 1.03,
            var g when g.Contains("very good") || g.Contains("b+") => 0.96,
            _ => 0.88
        };
        baseValue *= conditionMultiplier;
        factors.Add(new PriceEstimateFactor(
            "Condition Grade",
            $"{(conditionMultiplier >= 1 ? "+" : "")}{Math.Round((conditionMultiplier - 1) * 100, 1)}%",
            $"Condition assessed as '{request.ConditionGrade}'."));

        // Fuel / City market liquidity factor
        double fuelMultiplier = request.FuelType.ToLowerInvariant() switch
        {
            "electric" => 0.98,
            "hybrid" => 1.03,
            "petrol" => 1.02,
            _ => 0.97
        };
        baseValue *= fuelMultiplier;
        factors.Add(new PriceEstimateFactor(
            "Powertrain Demand (India)",
            $"{(fuelMultiplier >= 1 ? "+" : "")}{Math.Round((fuelMultiplier - 1) * 100, 1)}%",
            $"{request.FuelType} powertrain liquidity in {request.City ?? "Indian metro"} collector markets."));

        long fairValue = RoundToNearestTenThousand((long)baseValue);
        long minValue = RoundToNearestTenThousand((long)(fairValue * 0.91));
        long maxValue = RoundToNearestTenThousand((long)(fairValue * 1.09));

        var compSummary = comparables.Take(4).Select(c => (object)new
        {
            c.Id,
            Title = $"{c.Item.Year} {c.Item.Make} {c.Item.Model}",
            c.Item.Mileage,
            c.Item.City,
            c.Status,
            ReferencePriceInr = c.SoldAmount ?? c.CurrentHighBid ?? c.ReservePrice
        }).ToList();

        return new PriceEstimateResponse(
            minValue,
            fairValue,
            maxValue,
            exactMatches.Count >= 2 ? "Comparable Hedonic Statistical Model (DB-Backed)" : "Rule-Based Indian Market Valuation Model",
            "Indicative valuation derived from APEXBID listing records and Indian luxury depreciation curves. Not an official bank/insurance appraisal.",
            factors,
            compSummary);
    }

    public async Task<AssistantQueryResponse> AskAssistantAsync(AssistantQueryRequest request, CancellationToken ct = default)
    {
        var auctions = await dbContext.Auctions
            .Include(a => a.Item)
            .Where(a => a.ApprovalStatus == "Approved")
            .AsNoTracking()
            .ToListAsync(ct);

        var geminiKey = Environment.GetEnvironmentVariable("GEMINI_API_KEY") ?? config["AI:GeminiApiKey"];
        if (!string.IsNullOrWhiteSpace(geminiKey))
        {
            var geminiResult = await TryCallGeminiAsync(geminiKey, request, auctions, ct);
            if (geminiResult != null) return geminiResult;
        }

        return BuildDeterministicAssistantResponse(request, auctions);
    }

    private async Task<AssistantQueryResponse?> TryCallGeminiAsync(
        string apiKey,
        AssistantQueryRequest request,
        List<Auction> auctions,
        CancellationToken ct)
    {
        try
        {
            var contextItems = auctions.Take(32).Select(a => new
            {
                a.Id,
                Vehicle = $"{a.Item.Year} {a.Item.Make} {a.Item.Model} {a.Item.Variant}".Trim(),
                PriceInr = a.SoldAmount ?? a.CurrentHighBid ?? a.ReservePrice,
                a.ReservePrice,
                a.CurrentHighBid,
                Status = a.Status.ToString(),
                a.AuctionEnd,
                a.Item.City,
                a.Item.Mileage,
                a.Item.FuelType,
                a.Item.Transmission,
                a.Item.Horsepower,
                a.Item.EngineCapacity,
                a.Item.AccelerationZeroToHundred
            });

            var systemInstruction =
                "You are the APEXBID Automotive Concierge for India's luxury & performance car auction marketplace. " +
                "Format all prices in Indian Rupees (INR / ₹) using Lakhs (L) and Crores (Cr), and distances in km. " +
                "ONLY reference vehicles, bids, and facts present in the live database JSON below. Never invent vehicles or fake confidence scores.\n" +
                $"LIVE_INVENTORY_JSON: {JsonSerializer.Serialize(contextItems)}";

            var payload = new
            {
                contents = new[]
                {
                    new
                    {
                        parts = new[]
                        {
                            new { text = $"{systemInstruction}\n\nUser Question: {request.Question}" }
                        }
                    }
                }
            };

            var client = httpClientFactory.CreateClient();
            var url = $"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={apiKey}";
            using var resp = await client.PostAsJsonAsync(url, payload, ct);
            if (!resp.IsSuccessStatusCode) return null;

            using var doc = await JsonDocument.ParseAsync(await resp.Content.ReadAsStreamAsync(ct), cancellationToken: ct);
            var text = doc.RootElement
                .GetProperty("candidates")[0]
                .GetProperty("content")
                .GetProperty("parts")[0]
                .GetProperty("text")
                .GetString();

            if (string.IsNullOrWhiteSpace(text)) return null;

            var matched = FindReferencedVehicles(request.Question, auctions, request.AuctionId);
            return new AssistantQueryResponse(
                text,
                "Gemini Live Concierge",
                matched,
                GetDefaultPrompts());
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Gemini API call failed; falling back to local automotive engine.");
            return null;
        }
    }

    private static AssistantQueryResponse BuildDeterministicAssistantResponse(AssistantQueryRequest request, List<Auction> auctions)
    {
        var q = request.Question.Trim();
        var lower = q.ToLowerInvariant();
        var now = DateTime.UtcNow;

        // 1. Specific auction context
        if (!string.IsNullOrWhiteSpace(request.AuctionId))
        {
            var focused = auctions.FirstOrDefault(a => a.Id == request.AuctionId);
            if (focused != null && (lower.Contains("highest bid") || lower.Contains("current bid") || lower.Contains("this car") || lower.Contains("worth")))
            {
                var cur = focused.CurrentHighBid ?? 0;
                var msg = cur > 0
                    ? $"The {focused.Item.Year} {focused.Item.Make} {focused.Item.Model} currently has a high bid of {FormatInr(cur)} (Reserve: {FormatInr(focused.ReservePrice)}). Located in {focused.Item.City}, powered by {focused.Item.EngineCapacity} ({focused.Item.Horsepower} HP)."
                    : $"The {focused.Item.Year} {focused.Item.Make} {focused.Item.Model} has no bids yet. Opening reserve benchmark is {FormatInr(focused.ReservePrice)} with a minimum increment of {FormatInr(focused.MinBidIncrement)}.";
                return new AssistantQueryResponse(msg, "APEXBID Live Inventory Engine", [Summarize(focused)], GetDefaultPrompts());
            }
        }

        // 2. Ending soon query
        if (lower.Contains("ending soon") || lower.Contains("closing soon") || lower.Contains("about to end"))
        {
            var endingSoon = auctions
                .Where(a => a.Status == Status.Live && a.AuctionEnd > now)
                .OrderBy(a => a.AuctionEnd)
                .Take(5)
                .ToList();

            var lines = endingSoon.Select(a =>
            {
                var remaining = a.AuctionEnd - now;
                var bidText = a.CurrentHighBid > 0 ? $"Current Bid {FormatInr(a.CurrentHighBid.Value)}" : $"Reserve {FormatInr(a.ReservePrice)}";
                return $"- {a.Item.Year} {a.Item.Make} {a.Item.Model} ({a.Item.City}) — {bidText} · closes in {(int)remaining.TotalHours}h {remaining.Minutes}m";
            });

            return new AssistantQueryResponse(
                endingSoon.Count > 0
                    ? "Live auctions closing soonest:\n" + string.Join("\n", lines)
                    : "There are no live auctions closing soon at the moment.",
                "APEXBID Live Inventory Engine",
                endingSoon.Select(Summarize).ToList(),
                GetDefaultPrompts());
        }

        // 3. Compare two cars
        if (lower.Contains("compare") || lower.Contains(" vs "))
        {
            var mentioned = auctions
                .Where(a => lower.Contains(a.Item.Make.ToLowerInvariant()) || lower.Contains(a.Item.Model.ToLowerInvariant()))
                .GroupBy(a => $"{a.Item.Make} {a.Item.Model}")
                .Select(g => g.First())
                .Take(3)
                .ToList();

            if (mentioned.Count >= 2)
            {
                var compLines = mentioned.Select(a =>
                    $"- {a.Item.Year} {a.Item.Make} {a.Item.Model}: {a.Item.Horsepower} HP | {a.Item.Torque} | 0–100 in {a.Item.AccelerationZeroToHundred} | {a.Item.Transmission} | {a.Item.Mileage:N0} km | Price/Bid: {FormatInr(a.CurrentHighBid ?? a.ReservePrice)}");
                return new AssistantQueryResponse(
                    "Head-to-head specification & market comparison:\n" + string.Join("\n", compLines),
                    "APEXBID Live Inventory Engine",
                    mentioned.Select(Summarize).ToList(),
                    GetDefaultPrompts());
            }
        }

        // 4. Budget filter (e.g., "under 30 lakh", "under 1.5 crore", "within 50L")
        long? parsedBudget = request.BudgetInr ?? ParseIndianBudget(lower);
        if (parsedBudget.HasValue)
        {
            var withinBudget = auctions
                .Where(a => a.Status == Status.Live && (a.CurrentHighBid ?? a.ReservePrice) <= parsedBudget.Value)
                .OrderByDescending(a => a.Item.Horsepower)
                .Take(6)
                .ToList();

            if (withinBudget.Count > 0)
            {
                var lines = withinBudget.Select(a =>
                    $"- {a.Item.Year} {a.Item.Make} {a.Item.Model} ({a.Item.City}) — {FormatInr(a.CurrentHighBid ?? a.ReservePrice)} · {a.Item.Horsepower} HP · {a.Item.Mileage:N0} km");
                return new AssistantQueryResponse(
                    $"Top live auction vehicles within {FormatInr(parsedBudget.Value)}:\n" + string.Join("\n", lines),
                    "APEXBID Live Inventory Engine",
                    withinBudget.Select(Summarize).ToList(),
                    GetDefaultPrompts());
            }

            return new AssistantQueryResponse(
                $"No live auctions are currently priced under {FormatInr(parsedBudget.Value)}. Try expanding your budget to ₹35 Lakh or explore upcoming listings.",
                "APEXBID Live Inventory Engine",
                [],
                GetDefaultPrompts());
        }

        // 5. Highest bid query or brand/model search
        if (lower.Contains("highest bid"))
        {
            var topBids = auctions
                .Where(a => a.CurrentHighBid > 0)
                .OrderByDescending(a => a.CurrentHighBid)
                .Take(4)
                .ToList();
            var lines = topBids.Select(a => $"- {a.Item.Year} {a.Item.Make} {a.Item.Model}: Current High Bid {FormatInr(a.CurrentHighBid ?? 0)}");
            return new AssistantQueryResponse(
                topBids.Count > 0
                    ? "Highest active bids on APEXBID right now:\n" + string.Join("\n", lines)
                    : "No active bids placed yet across live listings.",
                "APEXBID Live Inventory Engine",
                topBids.Select(Summarize).ToList(),
                GetDefaultPrompts());
        }

        // 6. Performance / general vehicle keyword matching
        var matchedVehicles = FindReferencedVehicles(q, auctions, request.AuctionId);
        if (matchedVehicles.Count == 0 && (lower.Contains("performance") || lower.Contains("fast") || lower.Contains("supercar") || lower.Contains("suggest")))
        {
            var perf = auctions
                .Where(a => a.Status == Status.Live)
                .OrderByDescending(a => a.Item.Horsepower)
                .Take(5)
                .ToList();
            var lines = perf.Select(a => $"- {a.Item.Year} {a.Item.Make} {a.Item.Model} ({a.Item.Horsepower} HP, 0-100 in {a.Item.AccelerationZeroToHundred}) — {FormatInr(a.CurrentHighBid ?? a.ReservePrice)}");
            return new AssistantQueryResponse(
                "Recommended high-performance lots currently live:\n" + string.Join("\n", lines),
                "APEXBID Live Inventory Engine",
                perf.Select(Summarize).ToList(),
                GetDefaultPrompts());
        }

        if (matchedVehicles.Count > 0)
        {
            var matchingAuctions = auctions
                .Where(a => lower.Contains(a.Item.Make.ToLowerInvariant()) || lower.Contains(a.Item.Model.ToLowerInvariant()) || lower.Contains(a.Item.City.ToLowerInvariant()))
                .Take(4)
                .ToList();
            var lines = matchingAuctions.Select(a =>
                $"- {a.Item.Year} {a.Item.Make} {a.Item.Model} ({a.Item.City}) · {a.Status} · {FormatInr(a.CurrentHighBid ?? a.ReservePrice)}");
            return new AssistantQueryResponse(
                "Matching vehicles in the APEXBID catalog:\n" + string.Join("\n", lines),
                "APEXBID Live Inventory Engine",
                matchedVehicles,
                GetDefaultPrompts());
        }

        return new AssistantQueryResponse(
            $"APEXBID currently hosts {auctions.Count(a => a.Status == Status.Live)} live curated auctions across India. Ask me about vehicles under a budget (e.g. 'under Rs. 30 lakh'), head-to-head comparisons ('Compare BMW M4 and Audi RS5'), or auctions ending soon.",
            "APEXBID Live Inventory Engine",
            auctions.Where(a => a.IsFeatured && a.Status == Status.Live).Take(3).Select(Summarize).ToList(),
            GetDefaultPrompts());
    }

    private static List<object> FindReferencedVehicles(string question, List<Auction> auctions, string? auctionId)
    {
        var lower = question.ToLowerInvariant();
        var list = auctions
            .Where(a => a.Id == auctionId
                     || lower.Contains(a.Item.Make.ToLowerInvariant())
                     || lower.Contains(a.Item.Model.ToLowerInvariant())
                     || lower.Contains(a.Item.City.ToLowerInvariant()))
            .Take(4)
            .Select(Summarize)
            .ToList();
        return list;
    }

    private static object Summarize(Auction a) => new
    {
        a.Id,
        Title = $"{a.Item.Year} {a.Item.Make} {a.Item.Model}",
        a.Item.City,
        a.Item.Horsepower,
        a.Item.Mileage,
        a.Item.ImageUrl,
        Status = a.Status.ToString(),
        PriceInr = a.SoldAmount ?? a.CurrentHighBid ?? a.ReservePrice
    };

    private static long? ParseIndianBudget(string text)
    {
        var tokens = text.Replace(",", "").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        for (int i = 0; i < tokens.Length; i++)
        {
            if (double.TryParse(tokens[i], out var num))
            {
                var next = i + 1 < tokens.Length ? tokens[i + 1] : "";
                if (next.StartsWith("lakh") || next == "l") return (long)(num * 100_000);
                if (next.StartsWith("crore") || next == "cr") return (long)(num * 10_000_000);
                if (num >= 100_000) return (long)num;
            }
        }
        return null;
    }

    private static double InferBrandBaseInr(string make) => make.ToLowerInvariant() switch
    {
        "ferrari" or "lamborghini" => 34_000_000,
        "porsche" or "aston martin" or "audi" when true => 14_000_000,
        "bmw" or "mercedes-benz" or "mercedes-amg" or "mercedes" => 8_500_000,
        "land rover" or "range rover" => 11_000_000,
        "toyota" => 4_200_000,
        "skoda" or "volkswagen" => 2_200_000,
        "mahindra" or "tata" => 1_750_000,
        _ => 4_500_000
    };

    private static long RoundToNearestTenThousand(long value) => ((value + 5000) / 10000) * 10000;

    public static string FormatInr(long amount)
    {
        if (amount >= 10_000_000)
            return $"₹{amount / 10_000_000.0:0.##} Cr";
        if (amount >= 100_000)
            return $"₹{amount / 100_000.0:0.##} Lakh";
        return $"₹{amount:N0}";
    }

    private static List<string> GetDefaultPrompts() =>
    [
        "Which car is suitable under Rs. 30 lakh?",
        "Compare BMW M4 and Audi RS5",
        "Which auctions are ending soon?",
        "Suggest performance cars within Rs. 1.5 crore"
    ];
}
