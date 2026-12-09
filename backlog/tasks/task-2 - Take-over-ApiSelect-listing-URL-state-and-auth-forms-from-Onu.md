---
id: TASK-2
title: 'Take over ApiSelect, listing URL state and auth forms from Onu'
status: Done
assignee: []
created_date: '2026-12-09 07:46'
updated_date: '2026-12-09 08:08'
labels:
  - laravel
  - onu
dependencies: []
priority: medium
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Onu TASK-4 ('Move data fetching, URL listing state and auth forms out of Onu') removes three Laravel-backed pieces from Onu; this package becomes their home, built on Onu's display components through the Onu adapter (and on the generic adapter where it makes sense).

1. API-backed select: what Onu's ApiSelect did (url, search/page/per_page params, Laravel resource and paginator reading, mapping items to options, dependsOn/extra params, selected-label lookup, infinite scroll), rendered with Onu's new display-only async select that takes loadOptions(query, { page, signal }) => Promise<{ options, hasMore }>. Fold in or reuse the existing useRemoteOptions / Select2 isAjax support rather than duplicating it.
2. Listing URL state: Onu's useListingState (search, sort, page, per_page, filter[...], view synced with the URL, configurable param names) plus Laravel paginator meta reading, feeding Onu's now-controlled DataTable/ListingPage/FilterPanel/PerPage/Pagination. Reuse existing LaravelPaginationMeta/usePageQuery/listing code.
3. Auth forms: SignInForm, RegisterForm, ForgotPasswordForm, ResetPasswordForm with Laravel/Fortify field names, validation error handling and submit behaviour, rendered inside Onu's auth shell/layout component.

Source of the old behaviour: Onu's last commit before TASK-4 (git -C ../onu show HEAD:packages/onu/src/...).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 API-backed select available with parity to Onu's old ApiSelect (params, paginator/resource reading, mapping, dependsOn, infinite scroll, selected labels), with tests
- [x] #2 Listing URL state hook available with parity to Onu's old useListingState (param names, filters, sort, paging, view, history behaviour) and paginator meta helpers, wired to Onu's controlled listing components, with tests
- [x] #3 SignIn/Register/ForgotPassword/ResetPassword forms available on Onu's auth shell, with Laravel field names and 422 handling, with tests
- [x] #4 Onu adapter and tests pass against local Onu with TASK-4 applied; docs pages and examples for all three, migration notes from Onu's removed components; changeset; lint, typecheck, tests and build pass
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Ported Laravel API option loading and selected-label lookup, URL listing state and paginator normalization, and the four Fortify forms to the local Onu display components. HTML and shadcn remote option loading share the request parser. React Query was omitted: AsyncSelect owns cancellation, debounce, retry and pagination. Shared query caching, invalidation and closed-menu preload are documented migration differences. Added English/Dhivehi strings, migration examples, API reference and changeset. Node 24 lint, typecheck, 309 tests and production build passed. Additional format check reports the two Backlog CLI task markdown files. No commits or pushes.
<!-- SECTION:NOTES:END -->
