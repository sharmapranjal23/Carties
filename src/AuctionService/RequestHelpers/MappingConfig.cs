using AuctionService.DTOs;
using AuctionService.Entities;
using Contracts;
using Mapster;

namespace AuctionService.RequestHelpers;

public class MappingConfig : IRegister
{
    public void Register(TypeAdapterConfig config)
    {
        config.NewConfig<Auction, AuctionDto>()
            .Map(dest => dest.Status, src => src.Status.ToString())
            .Map(dest => dest.Make, src => src.Item.Make)
            .Map(dest => dest.Model, src => src.Item.Model)
            .Map(dest => dest.Variant, src => src.Item.Variant)
            .Map(dest => dest.Year, src => src.Item.Year)
            .Map(dest => dest.Color, src => src.Item.Color)
            .Map(dest => dest.Mileage, src => src.Item.Mileage)
            .Map(dest => dest.ImageUrl, src => src.Item.ImageUrl)
            .Map(dest => dest.ImageUrlsJson, src => src.Item.ImageUrlsJson)
            .Map(dest => dest.Has360View, src => src.Item.Has360View)
            .Map(dest => dest.PanoramaImagesJson, src => src.Item.PanoramaImagesJson)
            .Map(dest => dest.DocumentsJson, src => src.Item.DocumentsJson)
            .Map(dest => dest.Description, src => src.Item.Description)
            .Map(dest => dest.EngineCapacity, src => src.Item.EngineCapacity)
            .Map(dest => dest.Horsepower, src => src.Item.Horsepower)
            .Map(dest => dest.Torque, src => src.Item.Torque)
            .Map(dest => dest.TopSpeedKmh, src => src.Item.TopSpeedKmh)
            .Map(dest => dest.AccelerationZeroToHundred, src => src.Item.AccelerationZeroToHundred)
            .Map(dest => dest.FuelType, src => src.Item.FuelType)
            .Map(dest => dest.Transmission, src => src.Item.Transmission)
            .Map(dest => dest.Drivetrain, src => src.Item.Drivetrain)
            .Map(dest => dest.BodyType, src => src.Item.BodyType)
            .Map(dest => dest.City, src => src.Item.City)
            .Map(dest => dest.State, src => src.Item.State)
            .Map(dest => dest.RegistrationNumber, src => src.Item.RegistrationNumber)
            .Map(dest => dest.RegistrationYear, src => src.Item.RegistrationYear)
            .Map(dest => dest.OwnershipCount, src => src.Item.OwnershipCount)
            .Map(dest => dest.ConditionGrade, src => src.Item.ConditionGrade)
            .Map(dest => dest.InspectionScore, src => src.Item.InspectionScore)
            .Map(dest => dest.InspectionSummary, src => src.Item.InspectionSummary)
            .Map(dest => dest.InspectionReportJson, src => src.Item.InspectionReportJson);

        config.NewConfig<CreateAuctionDto, Auction>()
            .Map(dest => dest.ReservePrice, src => src.ReservePrice ?? 0)
            .Map(dest => dest.MinBidIncrement, src => src.MinBidIncrement ?? ComputeDefaultIncrement(src.ReservePrice ?? 0))
            .Map(dest => dest.Status, src => src.StartsAt.HasValue && src.StartsAt.Value > DateTime.UtcNow ? Status.Upcoming : Status.Live)
            .Map(dest => dest.Item, src => src);

        config.NewConfig<CreateAuctionDto, Item>()
            .Map(dest => dest.RegistrationYear, src => src.RegistrationYear ?? src.Year);

        config.NewConfig<UpdateAuctionDto, Item>()
            .IgnoreNullValues(true);

        config.NewConfig<Item, AuctionUpdated>()
            .Map(dest => dest.Id, src => src.Id);
    }

    private static int ComputeDefaultIncrement(int reservePrice) => reservePrice switch
    {
        >= 10_000_000 => 50_000,
        >= 2_500_000 => 25_000,
        _ => 10_000
    };
}
