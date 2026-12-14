using System.Security.Claims;
using Contracts;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using NotificationService.Handlers;
using NotificationService.Hubs;
using NotificationService.Services;
using Serilog;
using Wolverine;
using Wolverine.RabbitMQ;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((ctx, lc) => lc
    .ReadFrom.Configuration(ctx.Configuration)
    .WriteTo.Console());

builder.Services.AddSignalR();
builder.Services.AddHealthChecks();
builder.Services.AddSingleton<NotificationStore>();
builder.Services.AddScoped<AuctionCreatedHandler>();
builder.Services.AddScoped<AuctionFinishedHandler>();
builder.Services.AddScoped<BidPlacedHandler>();
builder.Services.AddScoped<AuctionExtendedHandler>();
builder.Services.AddScoped<OutbidAlertHandler>();
builder.Services.AddScoped<PaymentCompletedHandler>();

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.Authority = builder.Configuration["IdentityServiceUrl"];
        options.RequireHttpsMetadata = false;
        options.TokenValidationParameters.ValidateAudience = false;
        options.TokenValidationParameters.NameClaimType = "username";
        options.TokenValidationParameters.RoleClaimType = ClaimTypes.Role;
    });
builder.Services.AddAuthorization();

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
            .DeclareExchange("auction-finished", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("bid-placed", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("auction-extended", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("outbid-alert", ex => ex.ExchangeType = ExchangeType.Fanout)
            .DeclareExchange("payment-completed", ex => ex.ExchangeType = ExchangeType.Fanout)
            .BindExchange("auction-created").ToQueue("notification-auction-created")
            .BindExchange("auction-finished").ToQueue("notification-auction-finished")
            .BindExchange("bid-placed").ToQueue("notification-bid-placed")
            .BindExchange("auction-extended").ToQueue("notification-auction-extended")
            .BindExchange("outbid-alert").ToQueue("notification-outbid-alert")
            .BindExchange("payment-completed").ToQueue("notification-payment-completed")
            .AutoProvision();

        opts.ListenToRabbitQueue("notification-auction-created");
        opts.ListenToRabbitQueue("notification-auction-finished");
        opts.ListenToRabbitQueue("notification-bid-placed");
        opts.ListenToRabbitQueue("notification-auction-extended");
        opts.ListenToRabbitQueue("notification-outbid-alert");
        opts.ListenToRabbitQueue("notification-payment-completed");
    });
}

var app = builder.Build();

app.Services.GetRequiredService<NotificationStore>().EnsureCreated();

app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapHub<NotificationHub>("/notifications");

var api = app.MapGroup("/api/notifications").RequireAuthorization();
api.MapGet("/", (ClaimsPrincipal user, NotificationStore store) =>
{
    var username = user.Identity?.Name ?? "*";
    return Results.Ok(store.GetForUser(username));
});
api.MapGet("/emails", (ClaimsPrincipal user, NotificationStore store) =>
{
    var username = user.Identity?.Name ?? "";
    return Results.Ok(store.GetEmailsForUser(username, user.IsInRole("Admin")));
});
api.MapPost("/{id}/read", (string id, ClaimsPrincipal user, NotificationStore store) =>
{
    store.MarkRead(id, user.Identity?.Name ?? "*");
    return Results.Ok();
});
api.MapPost("/read-all", (ClaimsPrincipal user, NotificationStore store) =>
{
    store.MarkAllRead(user.Identity?.Name ?? "*");
    return Results.Ok();
});
api.MapPost("/reminders/{auctionId}", (string auctionId, ClaimsPrincipal user, NotificationStore store) =>
{
    var username = user.Identity?.Name;
    if (string.IsNullOrWhiteSpace(username)) return Results.Unauthorized();
    store.AddNotification(username, "Auction Reminder Set", $"We will alert you before auction {auctionId} closes.", "AuctionReminder", auctionId);
    store.LogSimulatedEmail(username, $"APEXBID Reminder Active: {auctionId}", $"Reminder scheduled for auction {auctionId}.");
    return Results.Ok(new { reminded = true, auctionId });
});

var internalGroup = app.MapGroup("/internal/events");
internalGroup.MapPost("/auction-created", async (AuctionCreated msg, HttpRequest req, IConfiguration cfg, AuctionCreatedHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});
internalGroup.MapPost("/bid-placed", async (BidPlaced msg, HttpRequest req, IConfiguration cfg, BidPlacedHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});
internalGroup.MapPost("/auction-finished", async (AuctionFinished msg, HttpRequest req, IConfiguration cfg, AuctionFinishedHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});
internalGroup.MapPost("/auction-extended", async (AuctionExtended msg, HttpRequest req, IConfiguration cfg, AuctionExtendedHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});
internalGroup.MapPost("/outbid-alert", async (OutbidAlert msg, HttpRequest req, IConfiguration cfg, OutbidAlertHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});
internalGroup.MapPost("/payment-completed", async (PaymentCompleted msg, HttpRequest req, IConfiguration cfg, PaymentCompletedHandler h) =>
{
    if (!IsAuth(req, cfg)) return Results.Unauthorized();
    await h.Handle(msg);
    return Results.Ok();
});

app.Run();

static bool IsAuth(HttpRequest req, IConfiguration cfg)
{
    var expected = cfg["InternalEventKey"] ?? "apexbid-local-relay-key";
    return req.Headers.TryGetValue("X-Internal-Event-Key", out var actual) && actual == expected;
}
