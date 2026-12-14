using SearchService.Services;

namespace SearchService.Endpoints;

public static class SearchEndpoints
{
    public static async Task<IResult> GetAuctionById(ISearchIndexStore store, string id)
    {
        var result = await store.GetByIdAsync(id);
        return result == null ? Results.NotFound() : Results.Ok(result);
    }

    public static async Task<IResult> GetSearchResults(
        ISearchIndexStore store,
        string? searchTerm,
        string? seller,
        string? winner,
        string? orderBy,
        string? filterBy,
        string? make,
        string? model,
        int? minPrice,
        int? maxPrice,
        int? minYear,
        int? maxYear,
        string? fuelType,
        string? transmission,
        string? city,
        int? maxMileage,
        string? bodyType,
        int pageNumber = 1,
        int pageSize = 12)
    {
        var req = new SearchFilterRequest(
            searchTerm,
            seller,
            winner,
            orderBy,
            filterBy,
            make,
            model,
            minPrice,
            maxPrice,
            minYear,
            maxYear,
            fuelType,
            transmission,
            city,
            maxMileage,
            bodyType,
            pageNumber,
            pageSize);

        var res = await store.SearchAsync(req);

        return Results.Ok(new
        {
            results = res.Results,
            pageCount = res.PageCount,
            totalCount = res.TotalCount
        });
    }
}
