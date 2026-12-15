using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityService.Pages;

[AllowAnonymous]
public class Index(IConfiguration config) : PageModel
{
    public string ClientAppUrl =>
        (config["ClientAppUrl"] ?? "http://localhost:3000")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .FirstOrDefault() ?? "http://localhost:3000";
}