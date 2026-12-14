"use client"

import * as React from "react"
import { useFieldState } from "./field"

type AttachmentId = string | number

export interface AttachmentChanges {
  removed: AttachmentId[]
  added: { key: string; file: File; name: string; description: string }[]
}

export interface AttachmentOptions {
  name: string
  existing?: readonly { id: AttachmentId }[]
  maxFiles?: number
  value?: AttachmentChanges
  defaultValue?: AttachmentChanges
  onValueChange?: (value: AttachmentChanges) => void
  disabled?: boolean
}

const empty: AttachmentChanges = { removed: [], added: [] }

/** Changes to the existing files are applied only when the owner submits the form. */
export function useAttachments({
  name,
  existing = [],
  maxFiles,
  defaultValue = empty,
  value: controlled,
  onValueChange,
  disabled,
}: AttachmentOptions) {
  const prefix = React.useId()
  const sequence = React.useRef(0)
  const [value, setValue] = useFieldState(name, defaultValue, {
    controlled,
    key: JSON.stringify([existing.map((f) => f.id), defaultValue]),
  })
  const total = existing.filter((f) => !value.removed.includes(f.id)).length + value.added.length
  const remaining = maxFiles === undefined ? undefined : Math.max(0, maxFiles - total)
  function change(next: AttachmentChanges) {
    if (disabled) return
    setValue(next)
    onValueChange?.(next)
  }
  function onToggleRemoved(id: AttachmentId) {
    const restore = value.removed.includes(id)
    if (!existing.some((item) => item.id === id) || (restore && remaining === 0)) return
    change({ ...value, removed: restore ? value.removed.filter((other) => other !== id) : [...value.removed, id] })
  }
  function onAddFiles(files: File[]) {
    const added = files.slice(0, remaining).map((file) => ({
      key: `${prefix}-picked-${sequence.current++}`,
      file,
      name: file.name.replace(/\.[^.]+$/, ""),
      description: "",
    }))
    if (added.length) change({ ...value, added: [...value.added, ...added] })
  }
  function onRemoveAdded(key: string) {
    change({ ...value, added: value.added.filter((item) => item.key !== key) })
  }
  function onUpdateAdded(key: string, patch: Partial<{ name: string; description: string }>) {
    change({ ...value, added: value.added.map((item) => (item.key === key ? { ...item, ...patch } : item)) })
  }
  return { value, total, remaining, onToggleRemoved, onAddFiles, onRemoveAdded, onUpdateAdded }
}
