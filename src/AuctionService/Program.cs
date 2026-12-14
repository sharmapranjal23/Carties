using System.Security.Claims;
using AuctionService.Data;
using AuctionService.Errors;
using AuctionService.Handlers;
using AuctionService.Services;
using AuctionService.Validators;
using Contracts;
using FluentValidation;
using Mapster;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Serilog;
using Wolverine;
using Wolverine.EntityFrameworkCore;
using Wolverine.Postgresql;
using Wolverine.RabbitMQ;

TypeAdapterConfig.GlobalSettings.Scan(typeof(Program).Assembly);

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .WriteTo.Console());

builder.Services.AddControllers();
builder.Services.AddGrpc();
builder.Services.AddHealthChecks();
builder.Services.AddOpenApi();
builder.Services.AddValidatorsFromAssemblyContaining<CreateAuctionValidator>();
builder.Services.AddHttpClient("InternalRelay", client => client.Timeout = TimeSpan.FromSeconds(5));
builder.Services.AddHttpClient();

var dbProvider = builder.Configuration["DatabaseProvider"] ?? "Postgres";
var messagingProvider = builder.Configuration["Messaging:Provider"] ?? "RabbitMQ";
var connString = builder.Configuration.GetConnectionString("DefaultConnection");
if (string.IsNullOrWhiteSpace(connString)) throw new Exception("Connection string is empty");

if (string.Equals(dbProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
{
    var dbFile = new Microsoft.Data.Sqlite.SqliteConnectionStringBuilder(connString).DataSource;
    var dbDir = Path.GetDirectoryName(Path.GetFullPath(dbFile, builder.Environment.ContentRootPath));
    if (!string.IsNullOrEmpty(dbDir)) Directory.CreateDirectory(dbDir);
    builder.Services.AddDbContext<AuctionDbContext>(options => options.UseSqlite(connString));
}
else if (string.Equals(messagingProvider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
{
    builder.Services.AddDbContextWithWolverineIntegration<AuctionDbContext>(options => options.UseNpgsql(connString));
}
else
{
    builder.Services.AddDbContext<AuctionDbContext>(options => options.UseNpgsql(connString));
}

builder.Services.AddScoped<IAuctionEventDispatcher, AuctionEventDispatcher>();
builder.Services.AddScoped<ValuationAndAiService>();
builder.Services.AddScoped<BidPlacedHandler>();
builder.Services.AddScoped<AuctionFinishedHandler>();
builder.Services.AddScoped<AuctionExtendedHandler>();

builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddProblemDetails();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = builder.Configuration["IdentityServiceUrl"];
        options.RequireHttpsMetadata = false;
        options.TokenValidationParameters.ValidateAudience = false;
        options.TokenValidationParameters.NameClaimType = "username";
        options.TokenValidationParameters.RoleClaimType = ClaimTypes.Role;
    });

if (string.Equals(messagingProvider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
{
    builder.Host.UseWolverine(opts =>
    {
        opts.PersistMessagesWithPostgresql(connString, "auctions_rmq");
        opts.UseEntityFrameworkCoreTransactions();
        opts.Policies.UseDurableOutboxOnAllSendingEndpoints();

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
            .BindExchange("auction-finished").ToQueue("auction-auction-finished")
            .BindExchange("bid-placed").ToQueue("auction-bid-placed")
            .BindExchange("auction-extended").ToQueue("auction-auction-extended")
            .AutoProvision();

        opts.PublishMessage<AuctionCreated>().ToRabbitExchange("auction-created");
        opts.PublishMessage<AuctionUpdated>().ToRabbitExchange("auction-updated");
        opts.PublishMessage<AuctionDeleted>().ToRabbitExchange("auction-deleted");
        opts.PublishMessage<PaymentCompleted>().ToRabbitExchange("payment-completed");

        opts.ListenToRabbitQueue("wolverine-dead-letter-queue");
        opts.ListenToRabbitQueue("auction-auction-finished");
        opts.ListenToRabbitQueue("auction-bid-placed");
        opts.ListenToRabbitQueue("auction-auction-extended");
    });
}

var app = builder.Build();

app.UseExceptionHandler();
app.UseStaticFiles();
app.UseAuthentication();
app.UseAuthorization();

app.MapOpenApi();
app.UseSwaggerUI(options =>
{
    options.SwaggerEndpoint("/openapi/v1.json", "APEXBID AuctionService API v1");
});

app.MapHealthChecks("/health");
app.MapControllers();
app.MapGrpcService<AuctionGrpcServer>();

// LocalDev HTTP Event Relay Receiver (runs exact same handlers as RabbitMQ mode)
var internalGroup = app.MapGroup("/internal/events");
internalGroup.MapPost("/bid-placed", async (BidPlaced msg, HttpRequest req, IConfiguration cfg, BidPlacedHandler handler, AuctionDbContext db) =>
{
    if (!IsAuthorizedInternal(req, cfg)) return Results.Unauthorized();
    await handler.Handle(msg, db);
    return Results.Ok();
});
internalGroup.MapPost("/auction-finished", async (AuctionFinished msg, HttpRequest req, IConfiguration cfg, AuctionFinishedHandler handler, AuctionDbContext db) =>
{
    if (!IsAuthorizedInternal(req, cfg)) return Results.Unauthorized();
    await handler.Handle(msg, db);
    return Results.Ok();
});
internalGroup.MapPost("/auction-extended", async (AuctionExtended msg, HttpRequest req, IConfiguration cfg, AuctionExtendedHandler handler, AuctionDbContext db) =>
{
    if (!IsAuthorizedInternal(req, cfg)) return Results.Unauthorized();
    await handler.Handle(msg, db);
    return Results.Ok();
});

try
{
    DbInitializer.InitDb(app);
}
catch (Exception e)
{
    Console.WriteLine($"Error initializing database: {e.Message}");
}

app.Run();

static bool IsAuthorizedInternal(HttpRequest req, IConfiguration cfg)
{
    var expected = cfg["InternalEventKey"] ?? "apexbid-local-relay-key";
    return req.Headers.TryGetValue("X-Internal-Event-Key", out var actual) && actual == expected;
}
