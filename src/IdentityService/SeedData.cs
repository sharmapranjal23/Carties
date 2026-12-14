using System.Security.Claims;
using Duende.IdentityModel;
using IdentityService.Data;
using IdentityService.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace IdentityService;

public class SeedData
{
    private static readonly string[] DefaultRoles = ["Admin", "Seller", "Buyer"];

    public static void EnsureSeedData(WebApplication app)
    {
        using var scope = app.Services.GetRequiredService<IServiceScopeFactory>().CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var dbProvider = config["DatabaseProvider"] ?? "Postgres";

        if (string.Equals(dbProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
        {
            context.Database.EnsureCreated();
        }
        else
        {
            context.Database.Migrate();
        }

        var roleMgr = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        foreach (var role in DefaultRoles)
        {
            if (!roleMgr.RoleExistsAsync(role).GetAwaiter().GetResult())
            {
                roleMgr.CreateAsync(new IdentityRole(role)).GetAwaiter().GetResult();
            }
        }

        var userMgr = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

        SeedUser(userMgr, "admin", "admin@apexbid.in", "Vikram Malhotra", "Mumbai", "+91-98201-44510",
            "Admin@123!", ["Admin", "Seller", "Buyer"], sellerVerified: true);

        SeedUser(userMgr, "alice", "AliceSmith@example.com", "Ananya Sharma", "Bengaluru", "+91-98450-11234",
            "Pass123$", ["Seller", "Buyer"], sellerVerified: true);

        SeedUser(userMgr, "bob", "BobSmith@example.com", "Rohan Kapoor", "New Delhi", "+91-98110-77890",
            "Pass123$", ["Seller", "Buyer"], sellerVerified: true);

        SeedUser(userMgr, "buyer1", "arjun.mehta@apexbid.in", "Arjun Mehta", "Pune", "+91-98220-55412",
            "Pass123$", ["Buyer"], sellerVerified: false);
    }

    private static void SeedUser(
        UserManager<ApplicationUser> userMgr,
        string username,
        string email,
        string fullName,
        string city,
        string phone,
        string password,
        string[] roles,
        bool sellerVerified)
    {
        var user = userMgr.FindByNameAsync(username).GetAwaiter().GetResult();
        if (user == null)
        {
            user = new ApplicationUser
            {
                UserName = username,
                Email = email,
                EmailConfirmed = true,
                FullName = fullName,
                City = city,
                Phone = phone,
                SellerVerified = sellerVerified
            };

            var result = userMgr.CreateAsync(user, password).GetAwaiter().GetResult();
            if (!result.Succeeded)
            {
                throw new Exception(result.Errors.First().Description);
            }

            result = userMgr.AddClaimsAsync(user, [new Claim(JwtClaimTypes.Name, fullName)]).GetAwaiter().GetResult();
            if (!result.Succeeded)
            {
                throw new Exception(result.Errors.First().Description);
            }

            Log.Debug("Seeded user {Username}", username);
        }

        var existingRoles = userMgr.GetRolesAsync(user).GetAwaiter().GetResult();
        var missingRoles = roles.Where(r => !existingRoles.Contains(r)).ToArray();
        if (missingRoles.Length > 0)
        {
            userMgr.AddToRolesAsync(user, missingRoles).GetAwaiter().GetResult();
        }
    }
}
