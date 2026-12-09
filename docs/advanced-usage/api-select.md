---
title: API-backed select
sidebar_position: 20
---

Use this import for the former Onu ApiSelect. GET requests send search, page and per_page. Laravel resource metadata drives infinite scroll. Pass mapOption for custom items or fetchById to resolve selected labels.

```tsx
import { ApiSelect } from "@javaabu/forms/onu"

<ApiSelect url="/api/islands" name="island_id" valueUrl="/api/islands/{value}" perPage={25} />
```

Onu's AsyncSelect requests pages on open and scroll, cancels stale searches, and handles retry. The forms adapter uses fetch directly. The former React Query cache, invalidation helpers, cache timing props and closed-menu preload are unavailable. Applications that need shared caching can provide a caching fetcher.
