using System.Security.Claims;
using Duende.IdentityModel;
using IdentityService.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.RazorPages;

namespace IdentityService.Pages.Account.Register;

[SecurityHeaders]
[AllowAnonymous]
public class Index(UserManager<ApplicationUser> userManager, IConfiguration config) : PageModel
{
    [BindProperty] public InputModel Input { get; set; } = null!;
    [BindProperty] public bool RegisterSuccess { get; set; }

    public string ClientAppUrl =>
        (config["ClientAppUrl"] ?? "http://localhost:3000")
        .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
        .FirstOrDefault() ?? "http://localhost:3000";

    public IActionResult OnGet(string? returnUrl)
    {
        Input = new InputModel
        {
            ReturnUrl = returnUrl
        };

        return Page();
    }

    public async Task<IActionResult> OnPost()
    {
        if (Input.Button != "register") return Redirect(ClientAppUrl);

        if (!ModelState.IsValid) return Page();

        var user = new ApplicationUser
        {
            UserName = Input.Username,
            Email = Input.Email,
            FullName = Input.FullName,
            City = "Mumbai",
            EmailConfirmed = true,
        };

        var result = await userManager.CreateAsync(user, Input.Password!);

        if (!result.Succeeded)
        {
            foreach (var error in result.Errors)
            {
                ModelState.AddModelError(string.Empty, error.Description);
            }
            return Page();
        }

        await userManager.AddClaimsAsync(user, [new Claim(JwtClaimTypes.Name, Input.FullName ?? Input.Username!)]);
        await userManager.AddToRolesAsync(user, ["Buyer", "Seller"]);

        RegisterSuccess = true;
        return Page();
    }
}
