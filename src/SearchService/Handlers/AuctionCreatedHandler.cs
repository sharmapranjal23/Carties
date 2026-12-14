using Contracts;
using Mapster;
using SearchService.Models;
using SearchService.Services;

namespace SearchService.Handlers;

public class TransientSearchException(string message) : Exception(message);

public class AuctionCreatedHandler
{
    private static readonly HashSet<string> FailedOnce = [];

    public async Task Handle(AuctionCreated message, ISearchIndexStore store)
    {
        if (message.Make == "fail-once" && FailedOnce.Add(message.Id))
        {
            throw new TransientSearchException($"Simulated failure for {message.Id}");
        }

        if (message.Make == "fail-always")
        {
            throw new TransientSearchException($"Simulated always failure for {message.Id}");
        }

        var item = message.Adapt<Item>();
        await store.UpsertAsync([item]);
    }
}
