using System.Security.Claims;
using Duende.IdentityModel;
using Duende.IdentityServer.Models;
using Duende.IdentityServer.Services;
using IdentityService.Models;
using Microsoft.AspNetCore.Identity;

namespace IdentityService.Services;

public class CustomProfileService(UserManager<ApplicationUser> userManager) : IProfileService
{
    public async Task GetProfileDataAsync(ProfileDataRequestContext context, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(context.Subject)
            ?? throw new InvalidOperationException("User not found");

        var existingClaims = await userManager.GetClaimsAsync(user);
        var roles = await userManager.GetRolesAsync(user);

        var claims = new List<Claim>
        {
            new("username", user.UserName ?? string.Empty),
            new(JwtClaimTypes.Email, user.Email ?? string.Empty),
            new("city", user.City ?? "Mumbai"),
            new("seller_verified", user.SellerVerified ? "true" : "false")
        };

        foreach (var role in roles)
        {
            claims.Add(new Claim(JwtClaimTypes.Role, role));
        }

        context.IssuedClaims.AddRange(claims);

        var nameClaim = existingClaims.FirstOrDefault(c => c.Type == JwtClaimTypes.Name);
        if (nameClaim != null)
        {
            context.IssuedClaims.Add(nameClaim);
        }
        else if (!string.IsNullOrWhiteSpace(user.FullName))
        {
            context.IssuedClaims.Add(new Claim(JwtClaimTypes.Name, user.FullName));
        }
    }

    public async Task IsActiveAsync(IsActiveContext context, CancellationToken ct)
    {
        var user = await userManager.GetUserAsync(context.Subject);
        context.IsActive = user is { IsSuspended: false };
    }
}
