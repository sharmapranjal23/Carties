using System.Security.Claims;
using BidService.Data;
using BidService.Endpoints;
using BidService.Handlers;
using BidService.Services;
using Contracts;
using Dapper;
using Mapster;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Serilog;
using Wolverine;
using Wolverine.Postgresql;
using Wolverine.RabbitMQ;

TypeAdapterConfig.GlobalSettings.Scan(typeof(Program).Assembly);
SqlMapper.AddTypeHandler(new UtcDateTimeHandler());
SqlMapper.AddTypeHandler(new NullableUtcDateTimeHandler());

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .WriteTo.Console());

builder.Services.AddSingleton<BidDbContext>();
builder.Services.AddHealthChecks();
builder.Services.AddHttpClient("InternalRelay", c => c.Timeout = TimeSpan.FromSeconds(5));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = builder.Configuration["IdentityServiceUrl"];
        options.RequireHttpsMetadata = false;
        options.TokenValidationParameters.ValidateAudience = false;
        options.TokenValidationParameters.NameClaimType = "username";
        options.TokenValidationParameters.RoleClaimType = ClaimTypes.Role;
    });

var connString = builder.Configuration.GetConnectionString("BidDbConnection");
if (string.IsNullOrWhiteSpace(connString)) throw new ArgumentException("Connection string is empty");

var messagingProvider = builder.Configuration["Messaging:Provider"] ?? "RabbitMQ";
if (string.Equals(messagingProvider, "RabbitMQ", StringComparison.OrdinalIgnoreCase))
{
    builder.Host.UseWolverine(opts =>
    {
        opts.PersistMessagesWithPostgresql(connString, "bids");
        opts.Policies.UseDurableOutboxOnAllSendingEndpoints();
        opts.Policies.AlwaysMakeScheduledMessagesDurable();

        opts.UseRabbitMq(rabbit =>
            {
                rabbit.HostName = builder.Configuration["RabbitMQ:Host"] ?? "localhost";
                rabbit.UserName = builder.Configuration["RabbitMQ:Username"] ?? "guest";
                rabbit.Password = builder.Configuration["RabbitMQ:Password"] ?? "guest";
            })
            .DeclareExchange("auction-created", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("bid-placed", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-finished", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-extended", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("outbid-alert", ex => ex.ExchangeType = ExchangeType.Fanout)
            .BindExchange("auction-created").ToQueue("bid-auction-created")
            .AutoProvision();

        opts.ListenToRabbitQueue("bid-auction-created");
        opts.PublishMessage<BidPlaced>().ToRabbitExchange("bid-placed");
        opts.PublishMessage<AuctionFinished>().ToRabbitExchange("auction-finished");
        opts.PublishMessage<AuctionExtended>().ToRabbitExchange("auction-extended");
        opts.PublishMessage<OutbidAlert>().ToRabbitExchange("outbid-alert");
    });
}

builder.Services.AddScoped<IBidRepository, BidRepository>();
builder.Services.AddScoped<IBidEventDispatcher, BidEventDispatcher>();
builder.Services.AddScoped<GrpcAuctionClient>();
builder.Services.AddScoped<AuctionCreatedHandler>();
builder.Services.AddScoped<CheckAuctionEndedHandler>();
builder.Services.AddHostedService<AuctionClosingBackgroundService>();

builder.Services.AddAuthorization();

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapBidEndpoints();

var internalGroup = app.MapGroup("/internal/events");
internalGroup.MapPost("/auction-created", async (AuctionCreated msg, HttpRequest req, IConfiguration cfg, AuctionCreatedHandler handler) =>
{
    var expected = cfg["InternalEventKey"] ?? "apexbid-local-relay-key";
    if (!req.Headers.TryGetValue("X-Internal-Event-Key", out var actual) || actual != expected)
        return Results.Unauthorized();
    await handler.Handle(msg);
    return Results.Ok();
});

try
{
    DbInitializer.InitDb(app);
}
catch (Exception e)
{
    Console.WriteLine($"Error initializing bid db: {e.Message}");
}

app.Run();

internal sealed class UtcDateTimeHandler : SqlMapper.TypeHandler<DateTime>
{
    public override void SetValue(System.Data.IDbDataParameter parameter, DateTime value)
        => parameter.Value = value.Kind == DateTimeKind.Utc ? value : DateTime.SpecifyKind(value, DateTimeKind.Utc);

    public override DateTime Parse(object value) => value switch
    {
        DateTime dt => DateTime.SpecifyKind(dt, DateTimeKind.Utc),
        string s => DateTime.SpecifyKind(DateTime.Parse(s, null, System.Globalization.DateTimeStyles.RoundtripKind), DateTimeKind.Utc),
        _ => DateTime.SpecifyKind(Convert.ToDateTime(value), DateTimeKind.Utc)
    };
}

internal sealed class NullableUtcDateTimeHandler : SqlMapper.TypeHandler<DateTime?>
{
    public override void SetValue(System.Data.IDbDataParameter parameter, DateTime? value)
        => parameter.Value = value.HasValue
            ? (value.Value.Kind == DateTimeKind.Utc ? value.Value : DateTime.SpecifyKind(value.Value, DateTimeKind.Utc))
            : DBNull.Value;

    public override DateTime? Parse(object value)
    {
        if (value == null || value is DBNull) return null;
        return value switch
        {
            DateTime dt => DateTime.SpecifyKind(dt, DateTimeKind.Utc),
            string s => DateTime.SpecifyKind(DateTime.Parse(s, null, System.Globalization.DateTimeStyles.RoundtripKind), DateTimeKind.Utc),
            _ => DateTime.SpecifyKind(Convert.ToDateTime(value), DateTimeKind.Utc)
        };
    }
}
