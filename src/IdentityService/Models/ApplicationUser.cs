using Microsoft.AspNetCore.Identity;

namespace IdentityService.Models;

public class ApplicationUser : IdentityUser
{
    public string? FullName { get; set; }
    public string? City { get; set; }
    public string? Phone { get; set; }
    public bool SellerVerified { get; set; }
    public bool IsSuspended { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
