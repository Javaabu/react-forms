"use client"

import * as React from "react"

import type { AutosaveIndicatorSlotProps } from "./adapter"
import { useFormState } from "./form-context"
import { registry } from "./registry"
import type { FormAction } from "./router"

export interface FormAutosaveWatchOptions {
  /** Exact submitted names. Defaults to non-file, non-password fields. */
  fields?: readonly string[]
  onSave: (data: FormData, signal: AbortSignal) => unknown
  delay?: number
  enabled?: boolean
}

export interface FormAutosaveOptions extends Partial<FormAutosaveWatchOptions> {
  /** Override the form action with a URL or Wayfinder route. */
  action?: FormAction
  method?: "post" | "put" | "patch" | "POST" | "PUT" | "PATCH"
}

type Indicator = Omit<AutosaveIndicatorSlotProps, "onRetry">
const idle: Indicator = { status: "idle", lastSavedAt: null }

/** Watch selected fields inside Form without invoking its submit transport. */
export function useFormAutosave({ fields, onSave, delay = 1000, enabled = true }: FormAutosaveWatchOptions) {
  const form = useFormState()
  const ref = form?.formRef
  const active = enabled && !form?.processing && !form?.disabled
  const names = JSON.stringify(fields ?? null)
  const save = React.useRef(onSave)
  const retry = React.useRef<() => void>(undefined)
  const [indicator, setIndicator] = React.useState(idle)

  const scope = JSON.stringify([names, active, delay, form?.resetVersion])
  const [previous, setPrevious] = React.useState(scope)
  if (previous !== scope) {
    setPrevious(scope)
    setIndicator(idle)
  }

  React.useEffect(() => {
    save.current = onSave
  }, [onSave])

  React.useEffect(() => {
    const element = ref?.current
    if (!element || !active) return

    const allowed = names === "null" ? null : new Set<string>(JSON.parse(names))
    const snapshot = () => {
      const data = new FormData()
      const passwords = new Set<string>()
      if (!allowed) {
        for (const control of element.elements) {
          if (control instanceof HTMLInputElement && control.type === "password") passwords.add(control.name)
        }
      }
      for (const [key, value] of new FormData(element)) {
        if (key === "_token" || key === "_method" || typeof value !== "string") continue
        if (allowed ? allowed.has(key) : !passwords.has(key)) data.append(key, value)
      }
      return { data, key: JSON.stringify([...data]) }
    }

    let latest = snapshot()
    let saved = latest.key
    let timer: ReturnType<typeof setTimeout> | undefined
    let running: AbortController | undefined
    let disposed = false

    // Serialize writes. An edit during a request supersedes any queued draft.
    async function flush() {
      timer = undefined
      if (disposed || running || latest.key === saved) return
      const draft = latest
      const request = new AbortController()
      running = request
      setIndicator({ status: "saving", lastSavedAt: null })
      try {
        await save.current(draft.data, request.signal)
        if (request.signal.aborted) return
        saved = draft.key
        if (latest.key === saved) setIndicator({ status: "saved", lastSavedAt: Date.now() })
      } catch {
        if (request.signal.aborted) return
        if (latest.key === draft.key) setIndicator({ status: "error", lastSavedAt: null })
        else if (latest.key === saved) setIndicator(idle)
      } finally {
        if (!request.signal.aborted) {
          running = undefined
          if (!timer && latest.key !== draft.key) void flush()
        }
      }
    }

    function changed() {
      if (disposed) return
      const next = snapshot()
      if (next.key === latest.key) return
      latest = next
      clearTimeout(timer)
      if (!running) setIndicator(latest.key === saved ? idle : { status: "saving", lastSavedAt: null })
      timer = setTimeout(() => void flush(), delay)
    }

    // Read after React commits controlled values and hidden adapter inputs.
    let scheduled = false
    function schedule() {
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => {
        scheduled = false
        changed()
      })
    }
    const unsubscribe = registry.subscribe(schedule)
    retry.current = () => void flush()
    element.addEventListener("input", schedule)
    element.addEventListener("change", schedule)
    return () => {
      disposed = true
      clearTimeout(timer)
      running?.abort()
      retry.current = undefined
      unsubscribe()
      element.removeEventListener("input", schedule)
      element.removeEventListener("change", schedule)
    }
  }, [ref, active, names, delay, form?.resetVersion])

  return { ...indicator, onRetry: () => retry.current?.() }
}
