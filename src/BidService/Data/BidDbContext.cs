using System.Data;
using Microsoft.Data.Sqlite;
using Npgsql;

namespace BidService.Data;

public class BidDbContext(IConfiguration config)
{
    private readonly string _connString = config.GetConnectionString("BidDbConnection")
        ?? throw new InvalidOperationException("BidDbConnection is missing");
    private readonly string _provider = config["DatabaseProvider"] ?? "Postgres";

    public bool IsSqlite => string.Equals(_provider, "Sqlite", StringComparison.OrdinalIgnoreCase);

    public IDbConnection CreateConnection()
    {
        IDbConnection conn = IsSqlite
            ? new SqliteConnection(_connString)
            : new NpgsqlConnection(_connString);
        conn.Open();
        return conn;
    }

    public IDbConnection DbConnection => CreateConnection();
}
