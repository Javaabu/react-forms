---
title: API-backed select
sidebar_position: 20
---

Import `ApiSelect` from `@javaabu/forms/onu`. The forms adapter fetches Laravel resource pages and maps each item to an option for Onu’s `AsyncSelect`. By default, GET requests include `page`, add `search` for a nonempty query and include `per_page` when you set `perPage`. Use `searchParam`, `pageParam` and `perPageParam` to match your endpoint.

For items like `{ id, name }`, the adapter maps the value and label automatically. Set `valueKey` and `labelKey` for other field names, or supply `mapOption`. For an edit form, provide known labels in `selectedOptions` or resolve missing labels with `valueUrl` or `fetchById(id, { signal })`. For dependent selects, pass `parentValue`: the control waits for a parent and sends it as `parent_id` (override with `parentParam`).

```tsx
import { ApiSelect } from "@javaabu/forms/onu"

<ApiSelect url="/api/islands" name="island_id" valueUrl="/api/islands/{value}" perPage={25} />
```

Onu's AsyncSelect requests pages on open and scroll, cancels stale searches, and handles retry. The forms adapter uses fetch directly. The former React Query cache, invalidation helpers, cache timing props and closed-menu preload are unavailable. Applications that need shared caching can provide a caching fetcher.
