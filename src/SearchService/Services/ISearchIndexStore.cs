using System.Text.Json;
using Meilisearch;
using Microsoft.Data.Sqlite;
using SearchService.Models;

namespace SearchService.Services;

public record SearchFilterRequest(
    string? SearchTerm,
    string? Seller,
    string? Winner,
    string? OrderBy,
    string? FilterBy,
    string? Make,
    string? Model,
    int? MinPrice,
    int? MaxPrice,
    int? MinYear,
    int? MaxYear,
    string? FuelType,
    string? Transmission,
    string? City,
    int? MaxMileage,
    string? BodyType,
    int PageNumber = 1,
    int PageSize = 10);

public record SearchPageResult(IReadOnlyCollection<Item> Results, int PageCount, int TotalCount);

public interface ISearchIndexStore
{
    Task ConfigureAsync();
    Task<Item?> GetByIdAsync(string id);
    Task UpsertAsync(IEnumerable<Item> items);
    Task DeleteAsync(string id);
    Task<SearchPageResult> SearchAsync(SearchFilterRequest request);
}

public class MeilisearchIndexStore(MeilisearchClient client) : ISearchIndexStore
{
    private const string IndexUid = "items";

    public async Task ConfigureAsync()
    {
        var index = client.Index(IndexUid);
        var settingsTask = await index.UpdateSettingsAsync(new Settings
        {
            SearchableAttributes = ["make", "model", "variant", "description", "city", "fuelType", "transmission"],
            FilterableAttributes =
            [
                "seller", "winner", "status", "auctionEnd", "approvalStatus",
                "make", "model", "fuelType", "transmission", "city", "bodyType",
                "year", "mileage", "reservePrice", "currentHighBid", "isFeatured"
            ],
            SortableAttributes = ["auctionEnd", "currentHighBid", "reservePrice", "createdAt", "updatedAt", "make", "model", "viewCount"]
        });
        await client.WaitForTaskAsync(settingsTask.TaskUid);
    }

    public async Task<Item?> GetByIdAsync(string id)
    {
        try
        {
            return await client.Index(IndexUid).GetDocumentAsync<Item>(id);
        }
        catch (MeilisearchApiError e) when (e.Code == "document_not_found")
        {
            return null;
        }
    }

    public async Task UpsertAsync(IEnumerable<Item> items)
    {
        var list = items.ToList();
        if (list.Count == 0) return;
        var task = await client.Index(IndexUid).AddDocumentsAsync(list, primaryKey: "id");
        await client.WaitForTaskAsync(task.TaskUid);
    }

    public async Task DeleteAsync(string id)
    {
        var task = await client.Index(IndexUid).DeleteOneDocumentAsync(id);
        await client.WaitForTaskAsync(task.TaskUid);
    }

    public async Task<SearchPageResult> SearchAsync(SearchFilterRequest req)
    {
        var filters = new List<string> { "approvalStatus = \"Approved\"" };
        if (!string.IsNullOrWhiteSpace(req.Seller)) filters.Add($"seller = \"{req.Seller}\"");
        if (!string.IsNullOrWhiteSpace(req.Winner)) filters.Add($"winner = \"{req.Winner}\"");
        if (!string.IsNullOrWhiteSpace(req.Make)) filters.Add($"make = \"{req.Make}\"");
        if (!string.IsNullOrWhiteSpace(req.Model)) filters.Add($"model = \"{req.Model}\"");
        if (!string.IsNullOrWhiteSpace(req.FuelType)) filters.Add($"fuelType = \"{req.FuelType}\"");
        if (!string.IsNullOrWhiteSpace(req.Transmission)) filters.Add($"transmission = \"{req.Transmission}\"");
        if (!string.IsNullOrWhiteSpace(req.City)) filters.Add($"city = \"{req.City}\"");
        if (!string.IsNullOrWhiteSpace(req.BodyType)) filters.Add($"bodyType = \"{req.BodyType}\"");
        if (req.MinYear.HasValue) filters.Add($"year >= {req.MinYear.Value}");
        if (req.MaxYear.HasValue) filters.Add($"year <= {req.MaxYear.Value}");
        if (req.MaxMileage.HasValue) filters.Add($"mileage <= {req.MaxMileage.Value}");
        if (req.MinPrice.HasValue) filters.Add($"(currentHighBid >= {req.MinPrice.Value} OR reservePrice >= {req.MinPrice.Value})");
        if (req.MaxPrice.HasValue) filters.Add($"(currentHighBid <= {req.MaxPrice.Value} OR reservePrice <= {req.MaxPrice.Value})");

        if (!string.IsNullOrWhiteSpace(req.FilterBy))
        {
            var now = DateTime.UtcNow;
            var dateFilter = req.FilterBy switch
            {
                "live" => $"status = \"Live\" AND auctionEnd > \"{now:o}\"",
                "finished" => $"(status = \"Finished\" OR status = \"ReserveNotMet\" OR auctionEnd < \"{now:o}\")",
                "endingSoon" => $"status = \"Live\" AND auctionEnd > \"{now:o}\" AND auctionEnd < \"{now.AddHours(10):o}\"",
                "upcoming" => "status = \"Upcoming\"",
                "featured" => $"isFeatured = true AND status = \"Live\"",
                _ => null
            };
            if (dateFilter != null) filters.Add(dateFilter);
        }

        List<string>? sort = req.OrderBy switch
        {
            "make" => ["make:asc", "model:asc"],
            "new" => ["createdAt:desc"],
            "endingSoon" => ["auctionEnd:asc"],
            "priceAsc" => ["currentHighBid:asc", "reservePrice:asc"],
            "priceDesc" => ["currentHighBid:desc", "reservePrice:desc"],
            "popular" => ["viewCount:desc"],
            _ => null
        };

        var query = new SearchQuery
        {
            Page = req.PageNumber < 1 ? 1 : req.PageNumber,
            HitsPerPage = Math.Clamp(req.PageSize, 1, 50),
            Filter = filters.Count > 0 ? string.Join(" AND ", filters) : null,
            Sort = sort,
        };

        var result = (PaginatedSearchResult<Item>)await client.Index(IndexUid)
            .SearchAsync<Item>(req.SearchTerm ?? string.Empty, query);

        return new SearchPageResult(result.Hits, result.TotalPages, result.TotalHits);
    }
}

public class SqliteSearchIndexStore : ISearchIndexStore
{
    private readonly string _connString;

    public SqliteSearchIndexStore(IConfiguration config, IWebHostEnvironment env)
    {
        var configured = config.GetConnectionString("SearchDbConnection");
        if (string.IsNullOrWhiteSpace(configured))
        {
            Directory.CreateDirectory(Path.Combine(env.ContentRootPath, "data"));
            _connString = "Data Source=data/apexbid_search.db";
        }
        else
        {
            var dbFile = new SqliteConnectionStringBuilder(configured).DataSource;
            var dbDir = Path.GetDirectoryName(Path.GetFullPath(dbFile, env.ContentRootPath));
            if (!string.IsNullOrEmpty(dbDir)) Directory.CreateDirectory(dbDir);
            _connString = configured;
        }
    }

    private SqliteConnection OpenConn()
    {
        var conn = new SqliteConnection(_connString);
        conn.Open();
        return conn;
    }

    public Task ConfigureAsync()
    {
        using var conn = OpenConn();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS search_items (
                id TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """;
        cmd.ExecuteNonQuery();
        return Task.CompletedTask;
    }

    public Task<Item?> GetByIdAsync(string id)
    {
        using var conn = OpenConn();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT payload FROM search_items WHERE id = @id";
        cmd.Parameters.AddWithValue("@id", id);
        var json = cmd.ExecuteScalar() as string;
        return Task.FromResult(json == null ? null : JsonSerializer.Deserialize<Item>(json));
    }

    public Task UpsertAsync(IEnumerable<Item> items)
    {
        using var conn = OpenConn();
        using var tx = conn.BeginTransaction();
        foreach (var item in items)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = tx;
            cmd.CommandText = """
                INSERT INTO search_items (id, payload, updated_at)
                VALUES (@id, @payload, @updatedAt)
                ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at;
                """;
            cmd.Parameters.AddWithValue("@id", item.Id);
            cmd.Parameters.AddWithValue("@payload", JsonSerializer.Serialize(item));
            cmd.Parameters.AddWithValue("@updatedAt", item.UpdatedAt.ToString("o"));
            cmd.ExecuteNonQuery();
        }
        tx.Commit();
        return Task.CompletedTask;
    }

    public Task DeleteAsync(string id)
    {
        using var conn = OpenConn();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "DELETE FROM search_items WHERE id = @id";
        cmd.Parameters.AddWithValue("@id", id);
        cmd.ExecuteNonQuery();
        return Task.CompletedTask;
    }

    public Task<SearchPageResult> SearchAsync(SearchFilterRequest req)
    {
        using var conn = OpenConn();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT payload FROM search_items";
        var all = new List<Item>();
        using (var reader = cmd.ExecuteReader())
        {
            while (reader.Read())
            {
                var item = JsonSerializer.Deserialize<Item>(reader.GetString(0));
                if (item != null) all.Add(item);
            }
        }

        var now = DateTime.UtcNow;
        IEnumerable<Item> q = all.Where(x => string.Equals(x.ApprovalStatus, "Approved", StringComparison.OrdinalIgnoreCase));

        if (!string.IsNullOrWhiteSpace(req.SearchTerm))
        {
            var term = req.SearchTerm.Trim();
            q = q.Where(x =>
                x.Make.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                x.Model.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                x.Variant.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                x.City.Contains(term, StringComparison.OrdinalIgnoreCase) ||
                x.Description.Contains(term, StringComparison.OrdinalIgnoreCase));
        }

        if (!string.IsNullOrWhiteSpace(req.Seller))
            q = q.Where(x => string.Equals(x.Seller, req.Seller, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.Winner))
            q = q.Where(x => string.Equals(x.Winner, req.Winner, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.Make))
            q = q.Where(x => string.Equals(x.Make, req.Make, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.Model))
            q = q.Where(x => x.Model.Contains(req.Model, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.FuelType))
            q = q.Where(x => string.Equals(x.FuelType, req.FuelType, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.Transmission))
            q = q.Where(x => string.Equals(x.Transmission, req.Transmission, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.City))
            q = q.Where(x => string.Equals(x.City, req.City, StringComparison.OrdinalIgnoreCase));
        if (!string.IsNullOrWhiteSpace(req.BodyType))
            q = q.Where(x => string.Equals(x.BodyType, req.BodyType, StringComparison.OrdinalIgnoreCase));
        if (req.MinYear.HasValue) q = q.Where(x => x.Year >= req.MinYear.Value);
        if (req.MaxYear.HasValue) q = q.Where(x => x.Year <= req.MaxYear.Value);
        if (req.MaxMileage.HasValue) q = q.Where(x => x.Mileage <= req.MaxMileage.Value);
        if (req.MinPrice.HasValue) q = q.Where(x => (x.SoldAmount ?? x.CurrentHighBid ?? x.ReservePrice) >= req.MinPrice.Value);
        if (req.MaxPrice.HasValue) q = q.Where(x => (x.SoldAmount ?? x.CurrentHighBid ?? x.ReservePrice) <= req.MaxPrice.Value);

        if (!string.IsNullOrWhiteSpace(req.FilterBy))
        {
            q = req.FilterBy switch
            {
                "live" => q.Where(x => x.Status == "Live" && x.AuctionEnd > now),
                "finished" => q.Where(x => x.Status is "Finished" or "ReserveNotMet" || x.AuctionEnd <= now),
                "endingSoon" => q.Where(x => x.Status == "Live" && x.AuctionEnd > now && x.AuctionEnd <= now.AddHours(10)),
                "upcoming" => q.Where(x => x.Status == "Upcoming"),
                "featured" => q.Where(x => x.IsFeatured && x.Status == "Live" && x.AuctionEnd > now),
                _ => q
            };
        }

        q = req.OrderBy switch
        {
            "make" => q.OrderBy(x => x.Make).ThenBy(x => x.Model),
            "new" => q.OrderByDescending(x => x.CreatedAt),
            "endingSoon" => q.OrderBy(x => x.AuctionEnd),
            "priceAsc" => q.OrderBy(x => x.CurrentHighBid ?? x.ReservePrice),
            "priceDesc" => q.OrderByDescending(x => x.CurrentHighBid ?? x.ReservePrice),
            "popular" => q.OrderByDescending(x => x.ViewCount),
            _ => q.OrderBy(x => x.AuctionEnd)
        };

        var filtered = q.ToList();
        int pageSize = Math.Clamp(req.PageSize, 1, 50);
        int page = req.PageNumber < 1 ? 1 : req.PageNumber;
        int totalCount = filtered.Count;
        int pageCount = totalCount == 0 ? 0 : (int)Math.Ceiling(totalCount / (double)pageSize);
        var paged = filtered.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return Task.FromResult(new SearchPageResult(paged, pageCount, totalCount));
    }
}
