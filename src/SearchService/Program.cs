using Contracts;
using Mapster;
using Meilisearch;
using SearchService.Data;
using SearchService.Endpoints;
using SearchService.Handlers;
using SearchService.Services;
using Serilog;
using Wolverine;
using Wolverine.ErrorHandling;
using Wolverine.RabbitMQ;

TypeAdapterConfig.GlobalSettings.Scan(typeof(Program).Assembly);

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .WriteTo.Console());

builder.Services.AddHealthChecks();

var searchProvider = builder.Configuration["Search:Provider"] ?? "Meilisearch";
if (string.Equals(searchProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddSingleton<ISearchIndexStore, SqliteSearchIndexStore>();
}
else
{
    builder.Services.AddSingleton(sp =>
    {
        var config = sp.GetRequiredService<IConfiguration>();
        return new MeilisearchClient(
            config["Meilisearch:Url"],
            config["Meilisearch:ApiKey"]);
    });
    builder.Services.AddSingleton<ISearchIndexStore, MeilisearchIndexStore>();
}

builder.Services.AddHttpClient<AuctionSvcHttpClient>()
    .AddStandardResilienceHandler(options =>
    {
        options.TotalRequestTimeout.Timeout = TimeSpan.FromMinutes(2);
        options.Retry.MaxRetryAttempts = 5;
        options.Retry.Delay = TimeSpan.FromSeconds(3);
    });

var messagingProvider = builder.Configuration["Messaging:Provider"] ?? "RabbitMQ";
if (string.Equals(messagingProvider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
{
    builder.Host.UseWolverine(opts =>
    {
        opts.UseRabbitMq(rabbit =>
            {
                rabbit.HostName = builder.Configuration["RabbitMQ:Host"] ?? "localhost";
                rabbit.UserName = builder.Configuration["RabbitMQ:Username"] ?? "guest";
                rabbit.Password = builder.Configuration["RabbitMQ:Password"] ?? "guest";
            })
            .DeclareExchange("auction-created", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-updated", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-deleted", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-finished", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("bid-placed", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-extended", ex => ex.ExchangeType = ExchangeType.Fanout)
            .BindExchange("auction-created").ToQueue("search-auction-created")
            .BindExchange("auction-updated").ToQueue("search-auction-updated")
            .BindExchange("auction-deleted").ToQueue("search-auction-deleted")
            .BindExchange("auction-finished").ToQueue("search-auction-finished")
            .BindExchange("bid-placed").ToQueue("search-bid-placed")
            .BindExchange("auction-extended").ToQueue("search-auction-extended")
            .AutoProvision();

        opts.ListenToRabbitQueue("search-auction-created");
        opts.ListenToRabbitQueue("search-auction-updated");
        opts.ListenToRabbitQueue("search-auction-deleted");
        opts.ListenToRabbitQueue("search-auction-finished");
        opts.ListenToRabbitQueue("search-bid-placed");
        opts.ListenToRabbitQueue("search-auction-extended");

        opts.OnException<TransientSearchException>()
            .RetryWithCooldown(
                TimeSpan.FromMilliseconds(500),
                TimeSpan.FromMilliseconds(500),
                TimeSpan.FromSeconds(1)).Then.MoveToErrorQueue();
    });
}

builder.Services.AddSingleton<AuctionCreatedHandler>();
builder.Services.AddSingleton<AuctionUpdatedHandler>();
builder.Services.AddSingleton<AuctionDeletedHandler>();
builder.Services.AddSingleton<AuctionFinishedHandler>();
builder.Services.AddSingleton<BidPlacedHandler>();
builder.Services.AddSingleton<AuctionExtendedHandler>();

var app = builder.Build();

app.MapHealthChecks("/health");
app.MapGet("/api/search", SearchEndpoints.GetSearchResults);
app.MapGet("/api/search/{id}", SearchEndpoints.GetAuctionById);

var internalGroup = app.MapGroup("/internal/events");
internalGroup.MapPost("/auction-created", async (AuctionCreated msg, HttpRequest req, IConfiguration cfg, AuctionCreatedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});
internalGroup.MapPost("/auction-updated", async (AuctionUpdated msg, HttpRequest req, IConfiguration cfg, AuctionUpdatedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});
internalGroup.MapPost("/auction-deleted", async (AuctionDeleted msg, HttpRequest req, IConfiguration cfg, AuctionDeletedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});
internalGroup.MapPost("/auction-finished", async (AuctionFinished msg, HttpRequest req, IConfiguration cfg, AuctionFinishedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});
internalGroup.MapPost("/bid-placed", async (BidPlaced msg, HttpRequest req, IConfiguration cfg, BidPlacedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});
internalGroup.MapPost("/auction-extended", async (AuctionExtended msg, HttpRequest req, IConfiguration cfg, AuctionExtendedHandler h, ISearchIndexStore store) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg, store);
    return Results.Ok();
});

try
{
    await DbInitializer.ConfigureIndex(app);
}
catch (Exception e)
{
    Console.WriteLine($"Failed to configure search store: {e.Message}");
}

if (!app.Environment.IsEnvironment("Test"))
{
    _ = Task.Run(async () =>
    {
        for (int attempt = 1; attempt <= 6; attempt++)
        {
            try
            {
                await DbInitializer.FetchMissingAuctions(app);
                break;
            }
            catch (Exception e)
            {
                Console.WriteLine($"Search sync attempt {attempt}/6 failed: {e.Message}");
                await Task.Delay(TimeSpan.FromSeconds(3));
            }
        }
    });
}

app.Run();

static bool IsAuth(HttpRequest req, IConfiguration cfg)
{
    var expected = cfg["InternalEventKey"] ?? "apexbid-local-relay-key";
    return req.Headers.TryGetValue("X-Internal-Event-Key", out var actual) && actual == expected;
}
