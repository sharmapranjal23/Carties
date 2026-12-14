using System.Reflection;
using Dapper;
using DbUp;
using Microsoft.Data.Sqlite;

namespace BidService.Data;

public class DbInitializer
{
    public static void InitDb(WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var config = scope.ServiceProvider.GetRequiredService<IConfiguration>();
        var dbProvider = config["DatabaseProvider"] ?? "Postgres";
        var connectionString = config.GetConnectionString("BidDbConnection")
            ?? throw new InvalidOperationException("BidDbConnection is missing");

        if (string.Equals(dbProvider, "Sqlite", StringComparison.OrdinalIgnoreCase))
        {
            var dbFile = new SqliteConnectionStringBuilder(connectionString).DataSource;
            var dir = Path.GetDirectoryName(Path.GetFullPath(dbFile, app.Environment.ContentRootPath));
            if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

            using var conn = new SqliteConnection(connectionString);
            conn.Open();
            conn.Execute("""
                PRAGMA journal_mode = WAL;
                CREATE TABLE IF NOT EXISTS auctions (
                    id TEXT PRIMARY KEY,
                    auctionend TEXT NOT NULL,
                    startsat TEXT NULL,
                    seller TEXT NOT NULL,
                    reserveprice INTEGER NOT NULL,
                    minbidincrement INTEGER NOT NULL DEFAULT 10000,
                    extensioncount INTEGER NOT NULL DEFAULT 0,
                    finished INTEGER NOT NULL DEFAULT 0
                );
                CREATE TABLE IF NOT EXISTS bids (
                    id TEXT PRIMARY KEY,
                    auctionid TEXT NOT NULL,
                    bidder TEXT NOT NULL,
                    bidtime TEXT NOT NULL,
                    amount INTEGER NOT NULL,
                    bidstatus INTEGER NOT NULL,
                    idempotencykey TEXT NULL,
                    isproxybid INTEGER NOT NULL DEFAULT 0,
                    suspiciousreason TEXT NULL
                );
                CREATE INDEX IF NOT EXISTS ix_bids_auctionid ON bids (auctionid);
                CREATE UNIQUE INDEX IF NOT EXISTS ix_bids_auction_idempotency
                    ON bids (auctionid, idempotencykey) WHERE idempotencykey IS NOT NULL;
                CREATE TABLE IF NOT EXISTS proxy_bids (
                    id TEXT PRIMARY KEY,
                    auctionid TEXT NOT NULL,
                    bidder TEXT NOT NULL,
                    maxamount INTEGER NOT NULL,
                    active INTEGER NOT NULL DEFAULT 1,
                    createdat TEXT NOT NULL,
                    updatedat TEXT NOT NULL
                );
                CREATE UNIQUE INDEX IF NOT EXISTS ix_proxy_bids_auction_bidder
                    ON proxy_bids (auctionid, bidder);
                """);
            return;
        }

        EnsureDatabase.For.PostgresqlDatabase(connectionString);

        var upgrader = DeployChanges.To
            .PostgresqlDatabase(connectionString)
            .WithScriptsEmbeddedInAssembly(Assembly.GetExecutingAssembly())
            .LogToConsole()
            .Build();

        var result = upgrader.PerformUpgrade();
        if (!result.Successful)
        {
            throw result.Error;
        }
    }
}
