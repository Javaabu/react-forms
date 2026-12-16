"use client"

import * as React from "react"

import { useFieldValue } from "../core/binding"
import { usePublishField } from "../core/registry"
import { splitFieldProps, useField, useFieldState, type FieldProps, type PlaceholderProps } from "./field"

type InputFieldProps = FieldProps & PlaceholderProps & { value?: unknown }

/** Shared lifecycle for editable fields with one value. Each control supplies its own conversion. */
export function useInputField<P extends InputFieldProps, T>(
  props: P,
  normalize: (raw: unknown) => T,
  { sensitive = false } = {},
) {
  const { field, rest } = splitFieldProps(props)
  const { value, placeholder, showPlaceholder, ...controlProps } = rest
  const f = useField({ ...field, placeholder, showPlaceholder })
  const bound = useFieldValue(field.name, field.model, field.default)
  // Passwords accept an explicit controlled value but never restore old input or model data.
  const initial = React.useMemo(() => normalize(sensitive ? "" : bound), [normalize, sensitive, bound])
  const [current, setCurrent] = useFieldState(field.name, initial, {
    controlled: value === undefined ? undefined : normalize(value),
  })

  usePublishField(
    {
      id: f.id,
      name: field.name,
      kind: "value",
      value: current,
      sensitive,
      disabled: f.disabled,
      label: f.labelText,
    },
    { duplicate: !sensitive },
  )

  return { field: f, current, setCurrent, controlProps }
}
