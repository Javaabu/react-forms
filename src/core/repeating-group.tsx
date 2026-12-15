"use client"

import * as React from "react"
import { Model, OldInput, getBoundValue, useBindTarget, useOldInput, type ModelProp } from "./binding"
import { FieldScopeContext, scopedName, type FieldScope } from "./field-scope"
import { useSaveValue, useSaveReader } from "./save-values"
import { useFormState, useResetVersion } from "./form-context"
import { bracketsToDots } from "../support/str"

export interface RepeatingGroupOptions<T extends object = Record<string, unknown>> {
  name: string
  nameFormat?: FieldScope["nameFormat"]
  model?: ModelProp
  defaultValue?: T[]
  defaultItem?: T | (() => T)
  /** Receives the source with the current registered values. By default copies omit the id. */
  duplicateItem?: (item: T, index: number) => T
  min?: number
  max?: number
  disabled?: boolean
  reorderable?: boolean
  duplicatable?: boolean
}

export interface RepeatingGroupRow {
  key: string
  index: number
  remove: () => void
  duplicate: () => void
}

interface Row {
  key: string
  model: unknown
  old?: Record<string, unknown>
  fields: FieldScope["fields"]
  groups: FieldScope["groups"]
}

function row(key: string, model: unknown, old?: Record<string, unknown>): Row {
  return { key, model, old, fields: new Map(), groups: new Map() }
}

// Copy the edited path only. A duplicate must never mutate the source model.
function withValue(data: Record<string, unknown>, path: string, value: unknown): Record<string, unknown> {
  const [first, ...rest] = bracketsToDots(path).split(".")
  if (!first) return data
  return { ...data, [first]: rest.length ? withValue({ ...(data[first] as object) }, rest.join("."), value) : value }
}

function snapshot(source: Row, retainId = false) {
  let item: Record<string, unknown> = { ...(source.model as object), ...source.old }
  const lists = new Map<string, unknown[]>()
  const radios = new Map<string, unknown>()
  for (const { name, kind, checked, value } of source.fields.values()) {
    if (!name) continue
    if (kind === "checkbox" && name.endsWith("[]")) {
      const values = lists.get(name) ?? []
      if (checked) values.push(value)
      lists.set(name, values)
    } else if (kind === "radio") {
      if (checked || !radios.has(name)) radios.set(name, checked ? value : null)
    } else {
      item = withValue(item, name, kind === "checkbox" ? !!checked : value)
    }
  }
  for (const [name, value] of [...lists, ...radios]) item = withValue(item, name, value)
  for (const [name, children] of source.groups) item = withValue(item, name, children())
  if (!retainId) delete item.id
  return item
}

function RowScope({
  source,
  prefix,
  nameFormat,
  disabled,
  children,
}: {
  source: Row
  prefix: string
  nameFormat: FieldScope["nameFormat"]
  disabled: boolean
  children: React.ReactNode
}) {
  const scope = React.useMemo(
    () => ({ prefix, nameFormat, disabled, fields: source.fields, groups: source.groups }),
    [prefix, nameFormat, disabled, source],
  )
  return (
    <FieldScopeContext.Provider value={scope}>
      <Model model={source.model}>
        <OldInput old={source.old ?? null}>{children}</OldInput>
      </Model>
    </FieldScopeContext.Provider>
  )
}

/** Headless collection operations. Fields keep their own state, including during moves. */
export function useRepeatingGroup<T extends object = Record<string, unknown>>({
  name,
  nameFormat: format,
  model,
  defaultValue = [],
  defaultItem,
  duplicateItem,
  min = 0,
  max = Infinity,
  disabled: disabledProp,
  reorderable = true,
  duplicatable = false,
}: RepeatingGroupOptions<T>) {
  const parent = React.useContext(FieldScopeContext)
  const nameFormat = format ?? parent?.nameFormat ?? "bracket"
  const fullName = scopedName(parent, name)
  const form = useFormState()
  const disabled = !!disabledProp || !!parent?.disabled || !!form?.disabled
  const bound = getBoundValue(useBindTarget(model), name)
  const old = useOldInput()
  const initial = Array.isArray(bound) ? bound : defaultValue
  const reset = useResetVersion(name)
  const groupKey = "group:" + fullName
  const previous = useSaveValue(groupKey, reset, old.hasKey(name) ? old.get(name) : undefined)
  const source = Array.isArray(previous) ? previous : initial
  const sequence = React.useRef(0)
  const create = () => (typeof defaultItem === "function" ? (defaultItem as () => T)() : (defaultItem ?? {}))
  const signature = JSON.stringify([reset, initial, previous])
  function seed(generation: number) {
    // A validation redirect can return fewer rows, or a different order.
    // Use the submitted ID for missing model fields whenever it is available.
    const byId = new Map(initial.filter((item) => item?.id != null).map((item) => [String(item.id), item]))
    const rows = Array.from({ length: Math.max(min, source.length) }, (_, i) => {
      const prior = Array.isArray(previous) ? previous[i] : undefined
      const boundRow = prior && Object.hasOwn(prior, "id") ? byId.get(String(prior.id)) : initial[i]
      return row(`initial-${generation}-${i}`, i < source.length ? boundRow : create(), prior)
    })
    return { signature, generation, rows }
  }
  const [state, setState] = React.useState(() => seed(0))
  if (signature !== state.signature) setState(seed(state.generation + 1))
  const { rows } = state
  useSaveReader(groupKey, () => rows.map((item) => snapshot(item, true)))
  const canAdd = !disabled && rows.length < max
  const canRemove = !disabled && rows.length > min
  const canDuplicate = duplicatable && canAdd
  const exists = (index: number) => Number.isInteger(index) && index >= 0 && index < rows.length

  React.useEffect(() => {
    if (!parent) return
    const groups = parent.groups
    groups.set(name, () => rows.map((item) => snapshot(item)))
    return () => {
      groups.delete(name)
    }
  }, [name, parent, rows])

  function replace(next: Row[]) {
    const positions = new Map(next.map((item, i) => [item.key, i]))
    form?.reindexErrors?.(
      fullName,
      rows.map((item) => positions.get(item.key) ?? -1),
    )
    setState({ ...state, rows: next })
  }
  function insert(index: number, item: T | object) {
    const next = rows.slice()
    next.splice(index, 0, row(`added-${sequence.current++}`, item))
    replace(next)
  }
  function append() {
    if (canAdd) insert(rows.length, create())
  }
  function remove(index: number) {
    if (canRemove && exists(index)) replace(rows.filter((_, i) => i !== index))
  }
  function move(from: number, to: number) {
    if (disabled || !reorderable || !exists(from) || !exists(to) || from === to) return
    const next = rows.slice()
    next.splice(to, 0, ...next.splice(from, 1))
    replace(next)
  }
  function duplicate(index: number) {
    if (!canDuplicate || !exists(index)) return
    const copy = snapshot(rows[index]!, !!duplicateItem)
    insert(index + 1, duplicateItem ? duplicateItem(copy as T, index) : copy)
  }
  function renderRow(index: number, children: React.ReactNode | ((row: RepeatingGroupRow) => React.ReactNode)) {
    const source = rows[index]!
    const actions = { key: source.key, index, remove: () => remove(index), duplicate: () => duplicate(index) }
    return (
      <RowScope
        key={source.key}
        source={source}
        nameFormat={nameFormat}
        prefix={nameFormat === "dot" ? `${fullName}.${index}` : `${fullName}[${index}]`}
        disabled={disabled}
      >
        {typeof children === "function" ? children(actions) : children}
      </RowScope>
    )
  }

  return {
    rows: rows.map(({ key }) => ({ key })),
    disabled,
    canAdd,
    canRemove,
    canDuplicate,
    append,
    remove,
    move,
    duplicate,
    renderRow,
  }
}
