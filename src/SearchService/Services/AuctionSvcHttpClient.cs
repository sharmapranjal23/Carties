using SearchService.Models;

namespace SearchService.Services;

public class AuctionSvcHttpClient(HttpClient httpClient, IConfiguration config, ISearchIndexStore indexStore)
{
    public async Task<List<Item>> GetItemsForSearch()
    {
        var existing = await indexStore.SearchAsync(new SearchFilterRequest(
            null, null, null, "new", null, null, null, null, null, null, null, null, null, null, null, null, 1, 1));

        var lastUpdated = existing.Results.OrderByDescending(x => x.UpdatedAt).FirstOrDefault()?.UpdatedAt;
        var dateParam = lastUpdated?.ToString("O") ?? string.Empty;

        var items = await httpClient.GetFromJsonAsync<List<Item>>(
            $"{config["AuctionSvcUrl"]}/api/auctions?date={Uri.EscapeDataString(dateParam)}"
        );

        return items ?? [];
    }
}
