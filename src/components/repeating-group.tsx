"use client"

import type * as React from "react"
import { useFieldErrors } from "../core/form-context"
import { useUi } from "../core/provider"
import { useRepeatingGroup, type RepeatingGroupOptions, type RepeatingGroupRow } from "../core/repeating-group"
import { useFormsTranslation } from "../core/strings"
import { useFieldNames } from "./field"

export interface RepeatingGroupProps<T extends object = Record<string, unknown>> extends RepeatingGroupOptions<T> {
  label?: React.ReactNode
  itemLabel?: (index: number) => React.ReactNode
  addLabel?: React.ReactNode
  emptyText?: React.ReactNode
  className?: string
  collapsible?: boolean
  children: React.ReactNode | ((row: RepeatingGroupRow) => React.ReactNode)
}

export function RepeatingGroup<T extends object = Record<string, unknown>>(props: RepeatingGroupProps<T>) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const { label } = useFieldNames(props)
  const errors = useFieldErrors(props.name)
  const group = useRepeatingGroup(props)
  const { min = 0, max = Infinity } = props
  const limits = [
    min > 0 && t("repeat_min", { count: min }),
    Number.isFinite(max) && t("repeat_max", { count: max }),
  ].filter(Boolean)
  return (
    <>
      <ui.RepeatingGroup
        rows={group.rows}
        label={label}
        limitsText={limits.join(" · ") || undefined}
        addLabel={props.addLabel}
        emptyText={props.emptyText}
        itemLabel={props.itemLabel}
        className={props.className}
        collapsible={props.collapsible}
        disabled={group.disabled}
        canAdd={group.canAdd}
        canRemove={group.canRemove}
        canDuplicate={group.canDuplicate}
        onAdd={group.append}
        onRemove={group.remove}
        onMove={props.reorderable === false ? undefined : group.move}
        onDuplicate={props.duplicatable ? group.duplicate : undefined}
        renderRow={(index) => group.renderRow(index, props.children)}
      />
      {errors.length ? <ui.FieldErrors errors={errors} /> : null}
    </>
  )
}
