using SearchService.Services;

namespace SearchService.Data;

public class DbInitializer
{
    public static async Task ConfigureIndex(WebApplication app)
    {
        var store = app.Services.GetRequiredService<ISearchIndexStore>();
        await store.ConfigureAsync();
    }

    public static async Task FetchMissingAuctions(WebApplication app)
    {
        var store = app.Services.GetRequiredService<ISearchIndexStore>();
        using var scope = app.Services.CreateScope();
        var auctionSvc = scope.ServiceProvider.GetRequiredService<AuctionSvcHttpClient>();

        var items = await auctionSvc.GetItemsForSearch();
        if (items.Count == 0)
        {
            Console.WriteLine("Search index is up to date with the AuctionService");
            return;
        }

        await store.UpsertAsync(items);
        Console.WriteLine($"Search index populated with {items.Count} items");
    }
}
