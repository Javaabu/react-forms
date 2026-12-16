"use client"

import * as React from "react"

import { useUi } from "../core/provider"
import { toFormString } from "../support/data"
import { Wysiwyg } from "./wysiwyg"
import { splitFieldProps, type FieldProps, type PlaceholderProps } from "./field"
import { useInputField } from "./use-input-field"

type NativeTextareaProps = Omit<
  React.ComponentProps<"textarea">,
  "name" | "id" | "value" | "defaultValue" | "placeholder" | "required" | "disabled" | "children"
>

export interface TextareaProps extends FieldProps, PlaceholderProps, NativeTextareaProps {
  /** Visible rows. Default `3`. */
  rows?: number
  /** Controlled value. Wins over old input, the model and `default`, as in Blade. */
  value?: string | null
  /** Grow with the content. Default `false`, so `rows` is respected as in Blade. */
  autoResize?: boolean
  /** Type Thaana from a Latin keyboard. */
  thaana?: boolean
  /** Render a rich text editor instead, like Blade's `<x-forms::textarea wysiwyg>` (see `Wysiwyg`). */
  wysiwyg?: boolean
}

/** `<x-forms::textarea>`. For a rich text editor use `Wysiwyg` (Blade's `wysiwyg` attribute). */
export function Textarea({ wysiwyg, ...props }: TextareaProps) {
  if (wysiwyg) {
    const { field, rest } = splitFieldProps(props)
    return (
      <Wysiwyg {...field} value={rest.value} placeholder={rest.placeholder} showPlaceholder={rest.showPlaceholder} />
    )
  }
  return <PlainTextarea {...props} />
}

function PlainTextarea(props: Omit<TextareaProps, "wysiwyg">) {
  const ui = useUi()
  const { field: f, current, setCurrent, controlProps } = useInputField(props, toFormString)
  const { rows = 3, autoResize = false, thaana, onChange, ...textareaProps } = controlProps

  return f.wrap(
    <ui.Textarea
      {...textareaProps}
      {...f.control}
      rows={rows}
      autoResize={autoResize}
      thaana={thaana}
      placeholder={f.placeholder}
      value={current}
      onChange={(event) => {
        setCurrent(event.target.value)
        onChange?.(event)
      }}
    />,
  )
}
