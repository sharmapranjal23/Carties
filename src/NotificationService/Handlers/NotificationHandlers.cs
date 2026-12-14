using Contracts;
using Microsoft.AspNetCore.SignalR;
using NotificationService.Hubs;
using NotificationService.Services;

namespace NotificationService.Handlers;

public class AuctionCreatedHandler(IHubContext<NotificationHub> hubContext, NotificationStore store)
{
    public async Task Handle(AuctionCreated message)
    {
        store.AddNotification("*", "New Lot Listed", $"{message.Year} {message.Make} {message.Model} is now open for bidding.", "AuctionCreated", message.Id);
        await hubContext.Clients.All.SendAsync("AuctionCreated", message);
    }
}

public class BidPlacedHandler(IHubContext<NotificationHub> hubContext)
{
    public async Task Handle(BidPlaced message)
    {
        await hubContext.Clients.All.SendAsync("BidPlaced", message);
    }
}

public class AuctionFinishedHandler(IHubContext<NotificationHub> hubContext, NotificationStore store)
{
    public async Task Handle(AuctionFinished message)
    {
        if (message.ItemSold && !string.IsNullOrWhiteSpace(message.Winner))
        {
            store.AddNotification(message.Winner, "Auction Won", $"Congratulations! You won auction {message.AuctionId} for ₹{message.Amount:N0}.", "AuctionWon", message.AuctionId);
            store.LogSimulatedEmail(message.Winner, $"APEXBID: You won auction {message.AuctionId}", $"Your winning bid of INR {message.Amount:N0} has been confirmed. Proceed to settlement in your dashboard.");
        }
        store.AddNotification(message.Seller, "Auction Concluded",
            message.ItemSold ? $"Your lot sold to {message.Winner} for ₹{message.Amount:N0}." : "Reserve price was not met.",
            "AuctionFinished", message.AuctionId);

        await hubContext.Clients.All.SendAsync("AuctionFinished", message);
    }
}

public class AuctionExtendedHandler(IHubContext<NotificationHub> hubContext, NotificationStore store)
{
    public async Task Handle(AuctionExtended message)
    {
        store.AddNotification("*", "Anti-Sniping Extension", $"Lot {message.AuctionId} extended by {message.ExtendedBySeconds}s due to late bidding.", "AuctionExtended", message.AuctionId);
        await hubContext.Clients.All.SendAsync("AuctionExtended", message);
    }
}

public class OutbidAlertHandler(IHubContext<NotificationHub> hubContext, NotificationStore store)
{
    public async Task Handle(OutbidAlert message)
    {
        store.AddNotification(message.OutbidUser, "You Have Been Outbid",
            $"New high bid of ₹{message.NewHighBid:N0} placed on {message.VehicleTitle}.",
            "OutbidAlert", message.AuctionId);
        store.LogSimulatedEmail(message.OutbidUser,
            $"APEXBID Outbid Alert: {message.VehicleTitle}",
            $"You were outbid by {message.NewHighBidder}. Current high bid is INR {message.NewHighBid:N0}.");

        await hubContext.Clients.All.SendAsync("OutbidAlert", message);
    }
}

public class PaymentCompletedHandler(IHubContext<NotificationHub> hubContext, NotificationStore store)
{
    public async Task Handle(PaymentCompleted message)
    {
        store.AddNotification(message.Username, "Payment Confirmed",
            $"{message.PaymentType} of ₹{message.AmountInr:N0} confirmed ({message.Status}).",
            "PaymentCompleted", message.AuctionId);
        store.LogSimulatedEmail(message.Username,
            $"APEXBID Payment Receipt: {message.PaymentId}",
            $"Your {message.PaymentType} of INR {message.AmountInr:N0} has been verified.");

        await hubContext.Clients.All.SendAsync("PaymentCompleted", message);
    }
}
