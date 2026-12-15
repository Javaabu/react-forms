"use client"

import * as React from "react"
import { getBoundValue, useBindTarget, useOldInput, type ModelProp } from "../core/binding"
import { FieldScopeContext, scopedId, scopedName } from "../core/field-scope"
import { useFormState } from "../core/form-context"
import { useUi } from "../core/provider"
import { usePublishField } from "../core/registry"
import { isEmpty, isNil, looseIncludes, toFormString, wrap } from "../support/data"
import { nameToId } from "../support/str"
import { splitFieldProps, useField, useFieldState, useLabelWithMarker, type FieldProps } from "./field"

/**
 * The checked state of a checkbox or radio, in javaabu/forms order:
 * 1. old input: checked when it contains `value` (missing old input means unchecked);
 * 2. bound value: an array is checked when it contains `value`, a scalar by its truthiness
 *    (for radios: when it equals `value`);
 * 3. `default`, when the bound value is `null`.
 */
export function useInitialChecked(
  name: string,
  model: ModelProp,
  value: unknown,
  fallback: unknown,
  compareScalar = false,
): boolean {
  const target = useBindTarget(model)
  const old = useOldInput()

  if (old.has) {
    const oldValue = old.get(name)
    return !isEmpty(oldValue) && looseIncludes(wrap(oldValue as unknown), value)
  }

  const bound = getBoundValue(target, name)
  if (Array.isArray(bound)) return looseIncludes(bound, value)
  if (isNil(bound)) return !isEmpty(fallback)
  // A radio is selected when the bound value is its value (Blade would check every radio of a group).
  return compareScalar ? looseIncludes([bound], value) : !isEmpty(bound)
}

/** Ids of grouped checkboxes (`channels[]`) get the value appended, so each one stays unique. */
export function choiceId(name: string, value: unknown, id?: string) {
  if (id) return id
  const base = nameToId(name)
  return name.endsWith("[]") ? `${base}-${toFormString(value)}` : base
}

export interface CheckboxProps extends Omit<FieldProps, "default"> {
  /** Value submitted when checked. Default `1`. */
  value?: string | number | boolean
  /** Checked when there is no old input and the bound value is `null`. Default `false`. */
  default?: boolean
  /** Controlled checked state. */
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  /** Label beside the box (Blade's default slot). With `inline`, `label` goes in the label column instead. */
  children?: React.ReactNode
  className?: string
}

/** `<x-forms::checkbox>`: a checkbox with model binding (booleans or arrays of values), old input and errors. */
export function Checkbox(props: CheckboxProps) {
  const ui = useUi()
  const { field, rest } = splitFieldProps(props)
  const { value = 1, checked, onCheckedChange, children, className } = rest
  const submitted = toFormString(value)
  const scope = React.useContext(FieldScopeContext)
  const id = choiceId(scopedName(scope, field.name), value, scopedId(scope, field.id))
  const f = useField({ ...field, controlId: id, labelInControl: !field.inline })
  const initial = useInitialChecked(field.name, field.model, value, field.default)
  const [current, setCurrent] = useFieldState(field.name, initial, {
    choice: submitted,
    controlled: checked,
    key: String(initial),
  })

  usePublishField({
    id,
    name: field.name,
    kind: "checkbox",
    value: submitted,
    checked: current,
    disabled: f.disabled,
    label: f.labelText,
  })

  const boxLabel = useLabelWithMarker(field.inline ? children : (children ?? f.label), field.required && !field.inline)

  return f.wrap(
    <ui.Checkbox
      {...f.control}
      className={className}
      value={submitted}
      checked={current}
      label={boxLabel || undefined}
      onCheckedChange={(state) => {
        setCurrent(state)
        onCheckedChange?.(state)
      }}
    />,
  )
}

type GroupListener = (selected: string) => void
const radioGroups = new WeakMap<object, Map<string, Set<GroupListener>>>()
const PAGE = {}

/**
 * Radio groups across any adapter (native radios, Radix buttons, …): `select()` tells the other
 * radios of the same name in the same form that they are no longer selected.
 */
function useRadioGroup(name: string, value: string, onUnselect: () => void) {
  const form = useFormState()
  const scope = form?.formRef ?? PAGE
  const unselect = React.useRef(onUnselect)
  React.useEffect(() => {
    unselect.current = onUnselect
  })
  const listener = React.useMemo<GroupListener>(
    () => (selected) => {
      if (selected !== value) unselect.current()
    },
    [value],
  )
  React.useEffect(() => {
    let groups = radioGroups.get(scope)
    if (!groups) radioGroups.set(scope, (groups = new Map()))
    let group = groups.get(name)
    if (!group) groups.set(name, (group = new Set()))
    group.add(listener)
    return () => {
      group.delete(listener)
    }
  }, [scope, name, listener])
  return () => {
    for (const other of radioGroups.get(scope)?.get(name) ?? []) other(value)
  }
}

export interface RadioProps extends Omit<FieldProps, "default"> {
  /** Value submitted when selected. Default `1`. */
  value?: string | number | boolean
  /** Selected when there is no old input and the bound value is `null`. Default `false`. */
  default?: boolean
  /** Controlled selected state. */
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
  /** Label beside the radio (Blade's default slot). */
  children?: React.ReactNode
  className?: string
}

/**
 * `<x-forms::radio>`: one radio button. Radios with the same `name` form a group,
 * as in plain HTML; give each a different `value`.
 */
export function Radio(props: RadioProps) {
  const ui = useUi()
  const { field, rest } = splitFieldProps(props)
  const { value = 1, checked, onCheckedChange, children, className } = rest
  const submitted = toFormString(value)
  const scope = React.useContext(FieldScopeContext)
  const id = choiceId(`${scopedName(scope, field.name)}[]`, value, scopedId(scope, field.id))
  const f = useField({ ...field, controlId: id, labelInControl: !field.inline })
  const initial = useInitialChecked(field.name, field.model, value, field.default, true)
  const [current, setCurrent] = useFieldState(field.name, initial, {
    choice: submitted,
    controlled: checked,
    key: String(initial),
  })

  // A radio only reports its own selection; the others of its group (same name, same form) unselect themselves.
  const selectInGroup = useRadioGroup(f.control.name, submitted, () => setCurrent(false))

  usePublishField({
    id,
    name: field.name,
    kind: "radio",
    value: submitted,
    checked: current,
    disabled: f.disabled,
    label: f.labelText,
  })

  const radioLabel = useLabelWithMarker(
    field.inline ? children : (children ?? f.label),
    field.required && !field.inline,
  )

  return f.wrap(
    <ui.Radio
      {...f.control}
      className={className}
      value={submitted}
      checked={current}
      label={radioLabel || undefined}
      onCheckedChange={(state) => {
        if (state) {
          setCurrent(true)
          selectInGroup()
        }
        onCheckedChange?.(state)
      }}
    />,
  )
}
