using System.Security.Claims;
using Duende.IdentityModel;
using IdentityService.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IdentityService.Controllers;

[ApiController]
[Route("api/identity")]
[Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme)]
public class IdentityApiController(UserManager<ApplicationUser> userManager) : ControllerBase
{
    public record UpdateProfileRequest(string? FullName, string? City, string? Phone);
    public record UpdateUserAdminRequest(bool? SellerVerified, bool? IsSuspended, string[]? Roles);

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile()
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var user = await userManager.FindByNameAsync(username);
        if (user == null) return NotFound();

        var roles = await userManager.GetRolesAsync(user);
        return Ok(new
        {
            user.Id,
            user.UserName,
            user.Email,
            user.FullName,
            user.City,
            user.Phone,
            user.SellerVerified,
            user.IsSuspended,
            user.CreatedAt,
            Roles = roles
        });
    }

    [HttpPut("profile")]
    public async Task<IActionResult> UpdateProfile(UpdateProfileRequest request)
    {
        var username = User.Identity?.Name;
        if (string.IsNullOrWhiteSpace(username)) return Unauthorized();

        var user = await userManager.FindByNameAsync(username);
        if (user == null) return NotFound();

        if (!string.IsNullOrWhiteSpace(request.FullName))
        {
            user.FullName = request.FullName.Trim();
            var existingClaims = await userManager.GetClaimsAsync(user);
            var nameClaim = existingClaims.FirstOrDefault(c => c.Type == JwtClaimTypes.Name);
            if (nameClaim != null) await userManager.RemoveClaimAsync(user, nameClaim);
            await userManager.AddClaimAsync(user, new Claim(JwtClaimTypes.Name, user.FullName));
        }

        if (!string.IsNullOrWhiteSpace(request.City))
            user.City = request.City.Trim();
        if (!string.IsNullOrWhiteSpace(request.Phone))
            user.Phone = request.Phone.Trim();

        await userManager.UpdateAsync(user);
        return Ok(new { user.UserName, user.FullName, user.City, user.Phone, user.SellerVerified });
    }

    [HttpGet("users")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme, Roles = "Admin")]
    public async Task<IActionResult> GetAllUsers()
    {
        var users = await userManager.Users.OrderBy(u => u.UserName).ToListAsync();
        var list = new List<object>();
        foreach (var user in users)
        {
            var roles = await userManager.GetRolesAsync(user);
            list.Add(new
            {
                user.Id,
                user.UserName,
                user.Email,
                user.FullName,
                user.City,
                user.Phone,
                user.SellerVerified,
                user.IsSuspended,
                user.CreatedAt,
                Roles = roles
            });
        }
        return Ok(list);
    }

    [HttpPut("users/{username}")]
    [Authorize(AuthenticationSchemes = JwtBearerDefaults.AuthenticationScheme, Roles = "Admin")]
    public async Task<IActionResult> UpdateUserByAdmin(string username, UpdateUserAdminRequest request)
    {
        var user = await userManager.FindByNameAsync(username);
        if (user == null) return NotFound();

        if (request.SellerVerified.HasValue)
            user.SellerVerified = request.SellerVerified.Value;
        if (request.IsSuspended.HasValue)
            user.IsSuspended = request.IsSuspended.Value;

        await userManager.UpdateAsync(user);

        if (request.Roles is { Length: > 0 })
        {
            var currentRoles = await userManager.GetRolesAsync(user);
            await userManager.RemoveFromRolesAsync(user, currentRoles);
            await userManager.AddToRolesAsync(user, request.Roles);
        }

        var updatedRoles = await userManager.GetRolesAsync(user);
        return Ok(new
        {
            user.Id,
            user.UserName,
            user.Email,
            user.FullName,
            user.City,
            user.SellerVerified,
            user.IsSuspended,
            Roles = updatedRoles
        });
    }
}
