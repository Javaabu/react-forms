---
id: TASK-3
title: Standardise Inertia submission on Inertia's <Form> component
status: Done
assignee: []
created_date: '2026-12-09 10:54'
updated_date: '2026-12-09 11:14'
labels: []
dependencies: []
ordinal: 3000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
@javaabu/forms/inertia reimplements submitting with router.visit and has a useForm() mode. Standardise on Inertia's own <Form>: react-forms' Form renders it and keeps the Blade API on top. Depends on the Onu layout wrapper (Onu task-5).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 With the inertia router, react-forms <Form> renders @inertiajs/react <Form>; Inertia slot state (errors, processing, progress, wasSuccessful, isDirty) feeds the core and the UI adapter
- [x] #2 Blade API kept: model binding, Wayfinder action, method spoofing, error bags, generated ids, resetOnSuccess, visit options mapped to Inertia Form props; Precognition and useFormContext usable
- [x] #3 useForm() mode and the router.visit submit path removed; native and fetch submission kept for non-Inertia apps
- [x] #4 Onu adapter feeds the Onu layout wrapper (no nested <form>); auth forms use the same path
- [x] #5 Tests, examples, docs (inertia.md etc.), upgrading notes and a changeset updated
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Inertia owns the form element and exposes its slot to the core. Adapters wrap the content, with the Onu layout wrapper shared by the auth forms. Named controls preserve model binding and Laravel method spoofing. Verified against the real Inertia 3.11 Form on Node 24 with pnpm check: 284 tests passed, library/browser bundle and examples built. Verified the v2.1 package exports Form. The v2 runtime was not exercised.
<!-- SECTION:NOTES:END -->
