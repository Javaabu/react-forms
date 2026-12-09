---
id: TASK-1
title: >-
  Own Laravel validation handling for Onu users and catch up with Onu's
  i18n/provider changes
status: Done
assignee: []
created_date: '2026-12-09 07:31'
updated_date: '2026-12-09 07:38'
labels:
  - laravel
  - onu
dependencies: []
priority: medium
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Onu (../onu) is dropping all Laravel validation parsing (Onu TASK-3: 'Onu displays errors, it doesn't parse them'): it no longer reads 422 bodies, axios errors or fetch Responses thrown from Form onSubmit, ValidationSummary no longer accepts a { message, errors } body, and FileInput uploads no longer parse Laravel 422 bodies. @javaabu/forms becomes the one place for that. It already implements most of it in src/core/errors.ts (ValidationError, getValidationErrors, readValidationErrors, selectErrorBag, focusFirstInvalid…) and its Onu adapter renders through Onu's display components, so this task is about parity, docs and compatibility.

Also, Onu's recent unreleased changes on its local-skeleton branch break this package's Onu docs/examples: Onu now uses @javaabu/i18n 0.2 for translation/locale (OnuProvider has no locale or messages prop; load Onu's dv lines from @javaabu/onu/locales/dv into the i18n translator; scoped sections use <Locale value="dv">), and OnuProvider manages the theme itself (no separate ThemeProvider).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Everything Onu removed has an equivalent here: 422/axios/Response/Inertia error extraction, ValidationError, error bags, upload 422 parsing for file uploads; parity gaps found against Onu's old validation.ts, form.tsx, _auth-shell.tsx and files/file-utils.ts are filled with tests
- [x] #2 Local development uses the sibling checkouts via pnpm overrides (@javaabu/onu -> ../onu/packages/onu, @javaabu/i18n -> ../i18n), with a comment to remove them before release; dependency ranges target the next Onu and i18n releases
- [x] #3 The Onu adapter and its tests pass against the local Onu with TASK-3 applied (no use of removed Onu APIs: ValidationPayload, readValidationErrors, OnuProvider locale/messages, Onu useTranslation)
- [x] #4 Docs and examples updated: installation, translations/dhivehi pages and examples/onu use OnuProvider without ThemeProvider and @javaabu/i18n for locale; errors.md has a 'Laravel validation with Onu' section covering what used to live in Onu's Forms & Laravel guide (422 bodies, axios, fetch, Inertia, focus and summary)
- [x] #5 Changeset added; lint, typecheck, tests and build pass
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Compared committed Onu form/auth/summary and file-utils behavior. Existing forms helpers cover 422/axios/fetch, bags and focus. Added general-only submit message and field-first upload notification regression tests, linked sibling dependencies, refreshed providers and locale documentation.

Verified on Node 24.23.0 against rebuilt sibling Onu with errors-map-only ValidationSummary. Lint, typecheck, 277 tests in 32 files and production build passed. Vitest bundles the linked UI and translation entries to avoid duplicate React hooks. Error extraction now also tolerates cyclic causes.
<!-- SECTION:NOTES:END -->
