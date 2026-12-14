using Contracts;
using SearchService.Services;

namespace SearchService.Handlers;

public class AuctionUpdatedHandler
{
    public async Task Handle(AuctionUpdated message, ISearchIndexStore store)
    {
        var item = await store.GetByIdAsync(message.Id);
        if (item == null) return;

        if (!string.IsNullOrWhiteSpace(message.Make)) item.Make = message.Make;
        if (!string.IsNullOrWhiteSpace(message.Model)) item.Model = message.Model;
        if (message.Variant != null) item.Variant = message.Variant;
        if (!string.IsNullOrWhiteSpace(message.Description)) item.Description = message.Description;
        if (message.Year.HasValue) item.Year = message.Year.Value;
        if (!string.IsNullOrWhiteSpace(message.Color)) item.Color = message.Color;
        if (message.Mileage.HasValue) item.Mileage = message.Mileage.Value;
        if (!string.IsNullOrWhiteSpace(message.FuelType)) item.FuelType = message.FuelType;
        if (!string.IsNullOrWhiteSpace(message.Transmission)) item.Transmission = message.Transmission;
        if (!string.IsNullOrWhiteSpace(message.BodyType)) item.BodyType = message.BodyType;
        if (!string.IsNullOrWhiteSpace(message.City)) item.City = message.City;
        if (!string.IsNullOrWhiteSpace(message.State)) item.State = message.State;
        if (!string.IsNullOrWhiteSpace(message.ConditionGrade)) item.ConditionGrade = message.ConditionGrade;
        if (!string.IsNullOrWhiteSpace(message.ImageUrl)) item.ImageUrl = message.ImageUrl;
        if (!string.IsNullOrWhiteSpace(message.ApprovalStatus)) item.ApprovalStatus = message.ApprovalStatus;
        if (message.IsFeatured.HasValue) item.IsFeatured = message.IsFeatured.Value;
        item.UpdatedAt = DateTime.UtcNow;

        await store.UpsertAsync([item]);
    }
}
