---
title: Listing URL state
sidebar_position: 21
---

Import `useListingState` from `@javaabu/forms` to keep search, sort, paging, filters and view in the URL. On initialization, query parameters take precedence over `defaultState`. Updates replace the current history entry so Back leaves the listing instead of undoing each filter change. Set `paramPrefix` for multiple listings, `paramNames` for custom keys, or `url: false` for local state. Selection and column visibility stay local.

Use `onValueChange` to request updated rows from your server. The hook calls it when the listing state changes. Mounting under StrictMode and passing a fresh inline `paramNames` object on re-render do not trigger requests.

Pass the Laravel response through `paginatorProps` to supply Onu’s controlled pagination props. Both this helper and React Forms’ `Pagination` use the server’s page URLs. When Laravel omits a numbered link, the helper derives it from the other URLs, keeping the query string, fragment and custom page parameter. It falls back to `path` when no template can be inferred. If neither is available, `normalizePagination(response).pageUrl?.(page)` returns `undefined` for unknown pages.

```tsx
import { useListingState, paginatorProps } from "@javaabu/forms"
import { ListingPage, Pagination } from "@javaabu/onu"

function UsersListing({ response, listingProps }) {
  const state = useListingState({ paramPrefix: "users_" })
  return (
    <>
      <ListingPage {...listingProps} state={state} />
      <Pagination {...paginatorProps(response)} onPageChange={state.setPage} />
    </>
  )
}
```

Pass the same controller to DataTable with `state={state}`. For standalone controls, bind FilterPanel with `value={state.filters} onApply={state.setFilters}`, PerPage with `value={state.perPage} onValueChange={state.setPerPage}`, and SearchBox with `onSearch={state.setSearch}`.
