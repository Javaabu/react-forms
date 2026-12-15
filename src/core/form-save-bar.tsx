"use client"

import * as React from "react"
import { nameToLabel } from "../support/str"
import { useUnsavedChangesGuard } from "./unsaved-changes-guard"
import type { FormSaveBarOptions, SaveBarSlotProps } from "./adapter"
import { FormStateProvider, useFormState } from "./form-context"
import { useUi } from "./provider"
import { registry } from "./registry"
import { SaveValuesContext, type SaveValues } from "./save-values"
import { useFormsTranslation } from "./strings"

type Changes = SaveBarSlotProps["changes"]
type Snapshot = { fields: Map<string, string[]>; values: SaveValues; restoreNative: () => void }

function fieldsOf(form: HTMLFormElement) {
  const fields = new Map<string, string[]>()
  for (const [name, value] of new FormData(form)) {
    if (name === "_token" || name === "_method" || (typeof value !== "string" && !value.name)) continue
    const values = fields.get(name) ?? []
    values.push(typeof value === "string" ? value : JSON.stringify([value.name, value.size, value.lastModified]))
    fields.set(name, values)
  }
  return fields
}

function capture(form: HTMLFormElement, readers: Map<string, () => unknown>): Snapshot {
  const restore: Array<() => void> = []
  const managed = new Set(registry.forForm(form).map((entry) => entry.name?.replace(/\[\]$/, "")))
  for (const el of form.elements) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement))
      continue
    if (
      !el.name ||
      managed.has(el.name.replace(/\[\]$/, "")) ||
      el.name === "_token" ||
      el.name === "_method" ||
      el.type === "file"
    )
      continue
    if (el instanceof HTMLSelectElement) {
      const values = Array.from(el.selectedOptions, (option) => option.value)
      restore.push(() => {
        for (const option of el.options) option.selected = values.includes(option.value)
      })
    } else if (el instanceof HTMLInputElement && ["checkbox", "radio"].includes(el.type)) {
      const checked = el.checked
      restore.push(() => {
        el.checked = checked
      })
    } else {
      const value = el.value
      restore.push(() => {
        el.value = value
      })
    }
  }
  return {
    fields: fieldsOf(form),
    values: new Map(Array.from(readers, ([name, read]) => [name, read()])),
    restoreNative: () => restore.forEach((fn) => fn()),
  }
}

function describe(
  form: HTMLFormElement,
  saved: Snapshot,
  labels: FormSaveBarOptions["labels"],
  { t, translate }: Pick<ReturnType<typeof useFormsTranslation>, "t" | "translate">,
) {
  const current = fieldsOf(form)
  const entries = registry.forForm(form)
  const controlsByName = new Map<string, (HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement)[]>()
  for (const el of form.elements) {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement))
      continue
    const controls = controlsByName.get(el.name) ?? []
    controls.push(el)
    controlsByName.set(el.name, controls)
  }
  const changes: Changes = []
  for (const key of new Set([...saved.fields.keys(), ...current.keys()])) {
    const values = current.get(key) ?? []
    if (JSON.stringify(saved.fields.get(key) ?? []) === JSON.stringify(values)) continue
    const matches = entries.filter((e) => e.name === key || e.name + "[]" === key)
    const entry = matches.find((e) => e.checked) ?? matches[0]
    const controls = controlsByName.get(key) ?? []
    const first = controls[0]
    const grouped = entry?.kind === "radio" || (entry?.kind === "checkbox" && matches.length > 1)
    const field =
      labels?.[key] ??
      (grouped
        ? translate(nameToLabel(key))
        : (entry?.label ?? first?.labels?.[0]?.textContent?.trim() ?? translate(nameToLabel(key))))
    if (
      matches.some((e) => e.sensitive) ||
      controls.some((el) => el.type === "password" || el.type === "file") ||
      !controls.length ||
      (controls.every((el) => el.type === "hidden") && !entry?.label)
    ) {
      changes.push({ key, field, description: t("save_changed", { field }) })
      continue
    }
    let value = values.join(", ")
    if (entry?.kind === "checkbox" && matches.length === 1) value = t(entry.checked ? "yes" : "no")
    else if (entry?.kind === "radio" || entry?.kind === "checkbox")
      value = matches
        .filter((e) => e.checked)
        .map((e) => e.label)
        .join(", ")
    else if (values.length && entry?.display !== undefined) value = entry.display
    else if (first instanceof HTMLSelectElement && value)
      value = Array.from(first.selectedOptions, (o) => o.label).join(", ")
    changes.push({ key, field, value })
  }
  return changes
}

interface Props {
  children: React.ReactNode
  showBar: boolean
  guard?: boolean
  options: FormSaveBarOptions
  saves: number
  resetOnSuccess?: boolean | string[]
  native: boolean
}

function useFormSaveBar({ guard, options, saves, resetOnSuccess, native }: Omit<Props, "children">) {
  const state = useFormState()!
  const { formRef, processing, disabled, status, resetVersion, setErrors } = state
  const { labels, onDiscard, guard: barGuard, ...props } = options
  const { t, translate } = useFormsTranslation()
  const [readers] = React.useState(() => new Map<string, () => unknown>())
  const saved = React.useRef<Snapshot | null>(null)
  const pending = React.useRef<Snapshot | null>(null)
  const completed = React.useRef(saves)
  const [restore, setRestore] = React.useState<{ version: number; values: SaveValues }>()
  const context = React.useMemo(() => ({ readers, restore }), [readers, restore])
  const [changes, setChanges] = React.useState<Changes>([])
  const dirty = changes.length > 0
  const formState = React.useMemo(() => ({ ...state, isDirty: dirty }), [state, dirty])
  const [dismissed, setDismissed] = React.useState(false)
  const [leaving, setLeaving] = React.useState(false)

  React.useEffect(() => {
    const form = formRef.current
    if (!form || disabled || processing) return
    const initial = !saved.current
    if (!saved.current || completed.current !== saves) {
      saved.current = resetOnSuccess || !pending.current ? capture(form, readers) : pending.current
      completed.current = saves
      pending.current = null
    }

    // Adapters can mount hidden controls after their first effect. Let them settle
    // before comparing, unless the user has already started editing.
    let initializing = initial
    let timer: ReturnType<typeof setTimeout> | undefined
    const update = () => {
      timer = undefined
      if (initializing) {
        saved.current = capture(form, readers)
        initializing = false
      }
      const next = describe(form, saved.current!, labels, { t, translate })
      setChanges((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next))
    }
    function schedule() {
      // A microtask can run between native input and React’s delegated onChange.
      // Wait until React has committed its controlled and hidden inputs.
      timer ??= setTimeout(update, 0)
    }
    function edit() {
      initializing = false
      schedule()
    }
    const submit = (event: Event) => {
      setDismissed(false)
      pending.current = capture(form, readers)
      if (native) {
        setLeaving(true)
        queueMicrotask(() => {
          if (event.defaultPrevented) setLeaving(false)
        })
      }
    }
    schedule()
    const unsubscribe = registry.subscribe(schedule)
    form.addEventListener("input", edit)
    form.addEventListener("change", edit)
    form.addEventListener("submit", submit, true)
    const observer = new MutationObserver(schedule)
    observer.observe(form, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["name", "value", "disabled", "checked"],
    })
    return () => {
      clearTimeout(timer)
      unsubscribe()
      observer.disconnect()
      form.removeEventListener("input", edit)
      form.removeEventListener("change", edit)
      form.removeEventListener("submit", submit, true)
    }
  }, [formRef, readers, disabled, processing, saves, resetVersion, resetOnSuccess, native, labels, t, translate])

  function discard() {
    const form = formRef.current
    if (!form || !saved.current || disabled || processing) return
    setRestore({ version: resetVersion + 1, values: saved.current.values })
    // Browsers clear file inputs on reset. A previously uploaded file does
    // not need to be selected again to return to a clean form.
    for (const el of form.elements) {
      if (el instanceof HTMLInputElement && el.type === "file") saved.current.fields.delete(el.name)
    }
    HTMLFormElement.prototype.reset.call(form)
    setChanges([])
    setDismissed(true)
    saved.current.restoreNative()
    setErrors(null)
    onDiscard?.()
  }

  const { dialog } = useUnsavedChangesGuard(
    (guard ?? barGuard ?? true) && dirty && !disabled && !processing && !leaving,
  )
  return {
    dialog,
    context,
    formState,
    bar: {
      ...props,
      changes,
      saving: processing,
      disabled: disabled && !processing,
      status: dismissed || status === "submitting" ? "idle" : status,
      onDiscard: discard,
    } satisfies Omit<SaveBarSlotProps, "children">,
  }
}

export function FormSaveBar({ children, ...options }: Props) {
  const { SaveBar } = useUi()
  const { context, formState, bar, dialog } = useFormSaveBar(options)
  const fields = <FormStateProvider value={formState}>{children}</FormStateProvider>
  return (
    <SaveValuesContext.Provider value={context}>
      {options.showBar ? <SaveBar {...bar}>{fields}</SaveBar> : fields}
      {dialog}
    </SaveValuesContext.Provider>
  )
}
