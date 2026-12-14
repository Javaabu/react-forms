---
title: Repeating groups
sidebar_position: 1.12
---

Use a repeating group for a list of records. Declare each field once with a name relative to the row. The same code works with HTML, shadcn and Onu.

```tsx
import { Form, FormsProvider, Hidden, RepeatingGroup, Submit, Text } from "@javaabu/forms"
import { onu } from "@javaabu/forms/onu"

export function Household() {
  return (
    <FormsProvider ui={onu}>
      <Form action="/household" method="POST" model={{ members: [{ id: 8, name: "އާމިނަތު" }] }}>
        <RepeatingGroup name="members" label="Family members" min={1} max={5} duplicatable collapsible>
          <Hidden name="id" />
          <Text name="name" label="Full name" thaana required />
          <Text name="relationship" thaana />
        </RepeatingGroup>
        <Submit>Save</Submit>
      </Form>
    </FormsProvider>
  )
}
```

The first name submits as `members[0][name]`. Laravel's `members.0.name` error appears beside that input. Moving the row changes its index, keeps current edits and moves field errors with it. Removing a row discards its errors. A form reset restores the starting collection.

## Options

| Prop | Behaviour |
| --- | --- |
| `name`, `model`, `defaultValue` | Read an array of records from old input, the bound model or the fallback array, in that order. |
| `nameFormat` | Defaults to `"bracket"` for native Laravel forms. Use `"dot"` for consumers expecting literal keys like `members.0.name`. Nested groups inherit the format. |
| `defaultItem` | Object or factory used for new rows and to fill the minimum. Defaults to an empty object. |
| `min`, `max` | Default to zero and unlimited. A maximum blocks new rows and retains existing records. Enforce server-side limits as well. |
| `reorderable`, `duplicatable`, `collapsible` | Moving is enabled by default. Opt in to copying and disclosure. Collapsed fields stay mounted and submit. |
| `duplicateItem(item, index)` | Return a new object from the current values. The default copy omits the record's `id`. Supply a callback to omit other unique values or choose an explicit list of fields. |
| `disabled` | Disable collection changes and the fields within each row. |
| `label`, `itemLabel(index)`, `addLabel`, `emptyText`, `className` | Customise the visible group, row and action labels and container. |

For nested collections, put another group inside a row. A `members` group inside `houses` produces names like `houses[0][members][1][name]`. A child component can use `useScopedFieldName("name")` to name a native input. Built-in fields already apply the scope.

For a custom layout use `useRepeatingGroup({ name: "members" })`. Map `rows` with each stable `key` and call `renderRow(index, children)` to establish the row scope. The hook exposes `append()`, `move(from, to)`, `remove(index)`, `duplicate(index)`, `disabled`, `canAdd`, `canRemove` and `canDuplicate`. The component also accepts a render function receiving `{ key, index, remove, duplicate }`.

## Moving from the standalone Onu component

Import the integrated group and fields from `@javaabu/forms`. Replace `createItem` with `defaultItem` and provide starting records through `model` or `defaultValue`. Remove per-row name builders and array update handlers. Each field manages its live value. Use native form submission or the form's submit callback to read the changes. For a collection controlled by external React state, pass `items`, stable keys and action callbacks directly to Onu.
