using AuctionService.DTOs;
using FluentValidation;

namespace AuctionService.Validators;

public class CreateAuctionValidator : AbstractValidator<CreateAuctionDto>
{
    public CreateAuctionValidator()
    {
        RuleFor(x => x.Make).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Model).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Color).NotEmpty().MaximumLength(100);
        RuleFor(x => x.Description).NotEmpty().MinimumLength(3).MaximumLength(4000);
        RuleFor(x => x.Year).InclusiveBetween(1930, DateTime.UtcNow.Year + 1);
        RuleFor(x => x.Mileage).GreaterThanOrEqualTo(0).LessThanOrEqualTo(1_000_000);
        RuleFor(x => x.ImageUrl).NotEmpty().MaximumLength(500);
        RuleFor(x => x.ReservePrice).GreaterThanOrEqualTo(0).When(x => x.ReservePrice.HasValue);
        RuleFor(x => x.AuctionEnd).GreaterThan(DateTime.UtcNow.AddMinutes(5))
            .WithMessage("Auction end time must be at least 5 minutes in the future.");
    }
}
