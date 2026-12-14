---
title: Inertia
sidebar_position: 2
---

With `router={inertia}`, react-forms renders Inertia’s own `<Form>`. Install the optional `@inertiajs/react` peer dependency, version 2.1+ or 3.x.

# The Inertia router

Set it once, in your layout or `createInertiaApp`'s `setup`:

```tsx
import { FormsProvider, mergeAdapters } from "@javaabu/forms"
import { inertia, inertiaLinks } from "@javaabu/forms/inertia"
import { onu } from "@javaabu/forms/onu"

const ui = mergeAdapters(onu, inertiaLinks)

export default function Layout({ children }) {
  return (
    <FormsProvider ui={ui} router={inertia}>
      {children}
    </FormsProvider>
  )
}
```

Then forms are plain Blade-style forms:

```tsx
import { Form, Text, Email, Submit } from "@javaabu/forms"
import { update } from "@/actions/App/Http/Controllers/UsersController"

export default function Edit({ user }) {
  return (
    <Form model={user} action={update} preserveScroll>
      <Text name="name" required />
      <Email name="email" required />
      <Submit>ސޭވްކުރޭ</Submit>
    </Form>
  )
}
```

Inertia reads named controls, including file inputs. Old input, model binding and field defaults provide their initial values. Laravel updates use POST with a hidden `_method` field.

Use `errorBag` for named bags and `summary` for the form’s error summary. Read processing, progress, errors, success and dirty state with `useFormStatus()`. Children can also call Inertia’s `useFormContext()` in versions that export it, including for Precognition validation.

Pass `only`, `replace`, `preserveScroll`, `preserveState`, `headers`, `transform` and `resetOnSuccess` on the form. Inertia handles submission events and the installed version determines which optional features are available.

# Without Inertia

Without a router, a form submits natively, like a Blade form. For JSON endpoints, use `fetchRouter` from `@javaabu/forms`: it posts the `FormData` with the CSRF token, shows a 422's errors and passes the response to `onSuccess`:

```tsx
import { FormsProvider, fetchRouter } from "@javaabu/forms"

<FormsProvider router={fetchRouter}>
  <Form action="/api/subscribers" onSuccess={(body) => toast(body.message)}>…</Form>
</FormsProvider>
```

Or handle it yourself with `onSubmit`. See [Validation errors](../basic-usage/errors).

# Writing a router

A router is `{ name, submit(request, callbacks), usePageErrors?, useOldInput?, useUrl? }` (`FormsRouter`). `submit` gets the URL, the real method, the `FormData`, the form element, the error bag and the visit options, and calls `onStart`, `onProgress`, `onSuccess`, `onError(errors)`, `onFailure(error)` and `onFinish`. The optional hooks return the current page's errors (every bag), old input and URL. `useUrl` must give the same URL on the server and the client (the Inertia router returns `usePage().url`): listing components read the query from it, so server-rendered pages hydrate without a mismatch.
