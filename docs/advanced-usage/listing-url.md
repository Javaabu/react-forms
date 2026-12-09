---
title: Listing URL state
sidebar_position: 21
---

Move the URL-backed useListingState import from Onu to forms. Search, sort, paging, filters and view survive reloads. Updates replace the current history entry. Supply paramNames to customize individual query keys.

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
