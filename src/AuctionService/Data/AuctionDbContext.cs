using AuctionService.Entities;
using Microsoft.EntityFrameworkCore;

namespace AuctionService.Data;

public class AuctionDbContext(DbContextOptions options) : DbContext(options)
{
    public DbSet<Auction> Auctions { get; set; }
    public DbSet<WatchlistItem> WatchlistItems { get; set; }
    public DbSet<RecentlyViewedItem> RecentlyViewedItems { get; set; }
    public DbSet<PaymentRecord> PaymentRecords { get; set; }
    public DbSet<AuctionReport> AuctionReports { get; set; }
    public DbSet<AuditLogEntry> AuditLogs { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Auction>(entity =>
        {
            entity.HasOne(x => x.Item)
                .WithOne(x => x.Auction)
                .HasForeignKey<Item>(x => x.Id)
                .IsRequired()
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(x => x.AuctionEnd);
            entity.HasIndex(x => x.Status);
            entity.HasIndex(x => x.Seller);
            entity.HasIndex(x => x.ApprovalStatus);
            entity.HasIndex(x => x.UpdatedAt);
        });

        modelBuilder.Entity<Item>(entity =>
        {
            entity.HasIndex(x => x.Make);
            entity.HasIndex(x => x.City);
            entity.HasIndex(x => x.FuelType);
            entity.HasIndex(x => x.Transmission);
        });

        modelBuilder.Entity<WatchlistItem>(entity =>
        {
            entity.HasIndex(x => new { x.Username, x.AuctionId }).IsUnique();
        });

        modelBuilder.Entity<RecentlyViewedItem>(entity =>
        {
            entity.HasIndex(x => new { x.Username, x.AuctionId }).IsUnique();
            entity.HasIndex(x => x.ViewedAt);
        });

        modelBuilder.Entity<PaymentRecord>(entity =>
        {
            entity.HasIndex(x => new { x.Username, x.AuctionId });
            entity.HasIndex(x => x.Status);
        });

        modelBuilder.Entity<AuctionReport>(entity =>
        {
            entity.HasIndex(x => x.AuctionId);
            entity.HasIndex(x => x.Status);
        });

        modelBuilder.Entity<AuditLogEntry>(entity =>
        {
            entity.HasIndex(x => x.Timestamp);
            entity.HasIndex(x => x.EntityId);
        });
    }
}
