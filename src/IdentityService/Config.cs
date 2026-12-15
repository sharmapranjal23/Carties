using Duende.IdentityModel;
using Duende.IdentityServer.Models;

namespace IdentityService;

public static class Config
{
    public static IEnumerable<IdentityResource> IdentityResources =>
    [
        new IdentityResources.OpenId(),
        new IdentityResources.Profile(),
        new IdentityResources.Email(),
        new IdentityResource("roles", "User roles", [JwtClaimTypes.Role])
    ];

    public static IEnumerable<ApiScope> ApiScopes =>
    [
        new ApiScope("auctionApp", "Auction app full access", [JwtClaimTypes.Role, "username", JwtClaimTypes.Name, JwtClaimTypes.Email, "city"])
    ];

    public static IEnumerable<Client> Clients(IConfiguration config)
    {
        var clientSecret = config["IdentityServer:ClientSecret"] ?? "NotASecret";
        var clientAppUrls = (config["ClientAppUrl"] ?? "http://localhost:3000")
            .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        var redirectUris = clientAppUrls
            .Append("http://localhost:3000")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(u => $"{u.TrimEnd('/')}/api/auth/oauth2/callback/duende")
            .ToArray();

        var postLogoutUris = clientAppUrls
            .Append("http://localhost:3000")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .Select(u => u.TrimEnd('/'))
            .ToArray();

        return
        [
            new()
            {
                ClientId = "bruno",
                ClientName = "Bruno API Client",
                AllowedScopes = { "openid", "profile", "email", "roles", "auctionApp" },
                AllowedGrantTypes = GrantTypes.ResourceOwnerPassword,
                ClientSecrets = { new Secret(clientSecret.Sha256()) },
            },
            new()
            {
                ClientId = "nextApp",
                ClientName = "APEXBID Web Client",
                ClientSecrets = { new Secret(clientSecret.Sha256()) },
                AllowedGrantTypes = GrantTypes.Code,
                RedirectUris = redirectUris,
                PostLogoutRedirectUris = postLogoutUris,
                AllowedScopes = { "openid", "profile", "email", "roles", "auctionApp" },
                AllowOfflineAccess = true,
                AccessTokenLifetime = 3600 * 24 * 30
            }
        ];
    }
}
