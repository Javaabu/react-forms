---
title: Forms, buttons and labels
sidebar_position: 1.1
---

```blade
<x-forms::form method="PATCH" :action="route('articles.update', $article)" :model="$article" files>
    <x-forms::text name="title" />
    <x-forms::submit>Save</x-forms::submit>
</x-forms::form>
```

```tsx
import { Form, Submit, Text } from "@javaabu/forms"
import { update } from "@/actions/App/Http/Controllers/ArticlesController"

export function EditArticle({ article }) {
  return (
    <Form model={article} action={update} files>
      <Text name="title" />
      <Submit>ސޭވްކުރޭ</Submit>
    </Form>
  )
}
```

# Form

`Form` follows Laravel's conventions:

- `PUT`, `PATCH` and `DELETE` are sent as `POST` with a hidden `_method` field.
- Non-GET forms get a `_token` field, from `FormsProvider csrfToken` or the `<meta name="csrf-token">` tag. `csrf={false}` leaves it out.
- `files` sets `enctype="multipart/form-data"`.
- `model` binds the fields inside, and `old` gives them old input ([Model binding](./model-binding)).
- `action` takes a URL or a Laravel Wayfinder route: `store()`, `update.form(user)`, or the function itself, called with `model` ([Wayfinder](../advanced-usage/wayfinder)). The route's method is used unless you pass `method`.

## Submitting

In this order:

| You pass | The form |
| --- | --- |
| `FormsProvider router={inertia}` | Inertia’s Form submits the named controls and owns the request lifecycle. |
| `onSubmit` | Calls it with the submitted values, including the clicked submit button’s name and value. Return a promise to show the processing state; throw a 422 to show its errors. |
| `FormsProvider router` | Submits through the configured router, such as `fetchRouter` for JSON endpoints. |
| nothing | Submits natively, like a Blade form. |

```tsx
<Form
  action="/subscribers"
  onSubmit={async (_values, event) => {
    const response = await fetch("/subscribers", {
      method: "POST",
      body: new FormData(event.currentTarget),
      headers: { Accept: "application/json" },
    })
    if (!response.ok) throw response // a 422 shows its errors under the fields
  }}
  onSuccess={() => alert("ސަބްސްކްރައިބް ކުރެވިއްޖެ")}
>
  <Text name="email" type="email" />
  <Submit />
</Form>
```

While a client-side submit runs, the form’s fields are disabled (`disableWhileProcessing={false}` keeps them enabled) and `Submit` shows a spinner. A second submit is ignored. If disabling a field drops focus, the form restores it when processing finishes unless the user moved elsewhere. Errors show under their fields; see [Validation errors](./errors).

## Form props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `action` | `string \| RouteDefinition \| RouteFormDefinition \| route function` | | Where the form submits. |
| `method` | `string` | the route's, else `POST` | HTTP method; spoofed for `PUT`, `PATCH`, `DELETE`. |
| `model` | `object` | | Binds the fields inside. Also passed to an `action` route function. |
| `files` | `boolean` | `false` | `multipart/form-data`. |
| `old` | `object \| null` | `FormsProvider old` | Old input for the fields inside. |
| `csrf` | `boolean` | `true` | Add `_token` to non-GET forms. |
| `errors` | `FormErrors` | | Errors to show. Wins over page errors. |
| `errorBag` | `string` | | The error bag to read (and to send with Inertia visits). |
| `summary` | `boolean` | `false` | Show the error summary at the top. A general message (a failed submit) shows there either way. |
| `summaryTitle` | `ReactNode` | "Please correct the errors below." | |
| `focusOnError` | `boolean` | `true` | Focus the first invalid field when errors arrive. |
| `disabled` | `boolean` | `false` | Disable every field. |
| `disableWhileProcessing` | `boolean` | `true` | Disable the fields while submitting. |
| `guard` | `boolean` | follows `saveBar` | [Warn before leaving with unsaved edits](./unsaved-changes-guard). |
| `saveBar` | `boolean`, layout or `FormSaveBarOptions` | `false` | [Save and discard edits](#save-bar). |
| `processing` | `boolean` | | Mark the form as processing yourself. |
| `onSubmit` | `(values, event) => unknown` | | Submit with your own code. |
| `onSuccess`, `onError`, `onProgress` | | | After a successful submit; after a failed one; upload progress (0–100). |
| `visitOptions`, `preserveScroll`, `preserveState`, `resetOnSuccess` | | | Router options ([Inertia](../advanced-usage/inertia)). |
| `components` | `Partial<FormsComponents>` | | Replace adapter components for this form ([UI adapters](../advanced-usage/adapters)). |

Other `<form>` attributes (`id`, `className`, `noValidate`, …) are passed to the form. `useFormStatus()` gives a component inside the form `processing`, `status`, `progress` and `errors`.

# Buttons

`<Submit />` shows the translated `forms::strings.submit` label (“Submit” in English and “ހުށަހަޅާ” in Dhivehi). Supply children to change the label. For an icon-only button, use `<Submit startIcon="check" aria-label="Save" />` or point `aria-labelledby` at visible text. Either attribute suppresses the default label.

```tsx
import { Button, ButtonGroup, LinkButton, Submit } from "@javaabu/forms"

<ButtonGroup>
  <Submit>ސޭވްކުރޭ</Submit>
  <Button color="light" onClick={() => history.back()}>ކެންސަލް</Button>
  <LinkButton url="/articles/create" color="outline-primary" startIcon="plus">
    Create New
  </LinkButton>
</ButtonGroup>
```

| Component | Blade | Props |
| --- | --- | --- |
| `Button` | `button` | `color` (default `primary`), `size` (`sm`, `md`, `lg`, `icon`), `type` (default `button`), `loading`, `startIcon`, `endIcon`, `animate`, and `<button>` attributes. |
| `Submit` | `submit` | `Button` with `type="submit"` and `animate`: a spinner on a valid submit and while the form processes (js-utilities' `animate-submit`). After a native submit the spinner stays until the page changes; it stops when the browser shows the page again from its back-forward cache, and when a handler prevented the submit. |
| `LinkButton` | `link-button` | `url`, `color`, `size`, `disabled`, `startIcon`, `endIcon`, and `<a>` attributes. |
| `ButtonGroup` | `button-group` | `inline` (default `true`; `false` stacks the buttons). |

`color` takes Blade's Bootstrap colours: `primary`, `secondary`, `success`, `danger`, `warning`, `info`, `light`, `dark`, `link` and `outline-*`. Each adapter maps them to its own variants (Onu: `danger` is `destructive`, `light` is `outline`, …). `startIcon` and `endIcon` take Blade's icon names (`pencil`, `trash-2`, `eye`, `check`, `plus`, …) or icon font classes; see [Icons](./icons).

# Labels, help and errors

| Component | Blade | Use |
| --- | --- | --- |
| `FormGroup` | `form-group` | Label, help and errors around any control: `<FormGroup name="color" label="ކުލަ"><MyColorPicker /></FormGroup>`. `blankLabel` keeps an empty label column; `wrap={false}` renders only the children. |
| `Label` | `label` | A label with the required marker: `<Label htmlFor="title" label="Title" required />`. |
| `LabelRequired` | `label-required` | The marker on its own (`text` defaults to `*`). |
| `InputHelp` | `input-help` | Help text. |
| `Errors` | `errors` | A field's errors anywhere in the form: `<Errors name="terms" />`. `firstOnly` (default `true`), and `bag` to read a named error bag. |
| `ErrorSummary` | `error-summary` | Every error, with links to the fields. See [Validation errors](./errors). |

# Accessibility

While loading, the built-in adapters keep `Submit` focusable, set `aria-busy` and `aria-disabled`, and ignore clicks. Passing `disabled` explicitly disables the native button. The surrounding `Form` guards against repeat client-side submissions while processing. Labels are tied to their controls, and errors are linked with `aria-describedby`. When errors arrive, the first invalid field takes focus.

## Save bar

Add `saveBar` to an edit form. The bar submits through the form's existing action or handler. You can omit the usual submit button.

```tsx
<Form key={user.id} model={user} action={update} saveBar>
  <Text name="name" />
  <Email name="email" />
  <Select name="role" options={{ viewer: "Viewer", editor: "Editor" }} />
</Form>
```

Save starts disabled. Inside the bar’s form, `useFormStatus().isDirty` reflects the tracked changes. Editing a named field shows the change and enables Save. Reverting all edits disables it again. Discard resets the form to the last successful submission or the values at mount. A failed submission keeps the edits. Draft autosaves are separate. Use a new form key when switching records. For externally controlled fields, supply `onDiscard` to reset your own state. File inputs clear on reset.

Onu shows a side panel on desktop and a bottom bar on phones. Choose `saveBar="side"` or `saveBar="bottom"` to force a layout. With `saveBar="floating"`, keep a regular submit button in the form. A second button appears when the regular one scrolls out of view. Set `target` to watch another element ref or `forceVisible` to always show it.

```tsx
<Form
  model={user}
  action={update}
  saveBar={{
    layout: "bottom",
    saveLabel: "Update user",
    successMessage: "User saved",
    labels: { role_id: "Role" },
  }}
>
  <Text name="name" />
  <Select name="role_id" options={roles} />
</Form>
```

Options also include `title`, `discardLabel`, `errorMessage` and `guard`. Set `guard: false` to opt out of the leave warning. All adapters share the same [navigation guard](./unsaved-changes-guard). Passwords and file inputs show only that the field changed. Static select options use their labels.

## Autosave

Add `autosave` to an edit form to save to its existing action and method after one second without edits. The adapter displays the save status below the children. Onu shows relative timestamps and Retry.

```tsx
<Form key={article.id} model={article} action={update} autosave>
  <Text name="title" />
  <Textarea name="body" />
  <Submit>Save</Submit>
</Form>
```

Each save runs the controller action. Use an update endpoint that can handle repeated requests. If the normal action creates a record, publishes content or sends notifications, give autosave a separate endpoint.

```tsx
<Form
  key={article.id}
  model={article}
  action={publish}
  autosave={{ action: saveDraft, fields: ["title", "body"], delay: 800 }}
>
  <Text name="title" />
  <Textarea name="body" />
  <Submit>Publish</Submit>
</Form>
```

- `action` accepts the same URL, Wayfinder route or model-bound function as `Form`. A separate URL defaults to POST. A Wayfinder route supplies its method. Override either with `method`, for example `autosave={{ action: "/drafts/7", method: "patch" }}`.
- Background saves use fetch with Laravel CSRF headers and POST with method spoofing for PUT and PATCH. Return a 2xx response on success. A failed request, including a 422, shows Retry. Autosave does not start an Inertia visit, run submit callbacks or change field validation errors.
- By default the snapshot includes successful text-valued controls except password inputs and transport metadata. Files are skipped. Limit `fields` to exact submitted names, including brackets. Repeated names are preserved.
- To supply storage yourself, set `onSave(data, signal)` instead of a route. It receives FormData without `_token` or `_method`. Reject its promise to show Retry. For custom placement, use `useFormAutosave({ onSave, fields, delay })` in a child instead of setting the prop.
- The initial values establish the baseline. Writes run one at a time, keeping the latest edit. Reset, unmount, processing, disabling the form or setting `enabled: false` cancel queued saves and signal active requests to abort. Key the form by record.
