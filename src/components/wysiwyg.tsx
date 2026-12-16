"use client"

import type * as React from "react"
import { useUi } from "../core/provider"
import { toFormString } from "../support/data"
import type { FieldProps, PlaceholderProps } from "./field"
import { useInputField } from "./use-input-field"

export interface WysiwygProps extends FieldProps, PlaceholderProps {
  /** Controlled HTML. */
  value?: string | null
  onChange?: (html: string) => void
  className?: string
}

/**
 * `<x-forms::wysiwyg>` (and `<x-forms::textarea wysiwyg>`): a rich text editor
 * that submits HTML. The editor comes from the adapter (`@javaabu/forms/onu/editor`
 * for Onu's Tiptap editor); without one it is a plain textarea.
 */
export function Wysiwyg(props: WysiwygProps): React.JSX.Element {
  const ui = useUi()
  const { field: f, current, setCurrent, controlProps } = useInputField(props, toFormString)
  const { onChange, className } = controlProps

  return f.wrap(
    <ui.Wysiwyg
      {...f.control}
      className={className}
      placeholder={f.placeholder}
      value={current}
      onValueChange={(html) => {
        setCurrent(html)
        onChange?.(html)
      }}
    />,
  )
}
