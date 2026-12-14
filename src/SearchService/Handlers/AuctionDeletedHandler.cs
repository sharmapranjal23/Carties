using Contracts;
using SearchService.Services;

namespace SearchService.Handlers;

public class AuctionDeletedHandler
{
    public async Task Handle(AuctionDeleted message, ISearchIndexStore store)
    {
        await store.DeleteAsync(message.Id);
    }
}
