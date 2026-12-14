"use client"

import * as React from "react"
import type { RepeatingGroupSlotProps } from "../../core/adapter"
import { useUi } from "../../core/provider"
import { useReveal } from "../../core/reveal"
import { useFormsTranslation } from "../../core/strings"

function Row({
  title,
  collapsible,
  children,
  actions,
}: {
  title: React.ReactNode
  collapsible?: boolean
  children: React.ReactNode
  actions: React.ReactNode
}) {
  const [closed, setClosed] = React.useState(false)
  const ref = React.useRef<HTMLLIElement>(null)
  const id = React.useId()
  useReveal(ref, () => setClosed(false))
  return (
    <li ref={ref} className="grid gap-3 rounded-lg border p-3" onInvalidCapture={() => setClosed(false)}>
      {collapsible ? (
        <button type="button" aria-expanded={!closed} aria-controls={id} onClick={() => setClosed(!closed)}>
          {title}
        </button>
      ) : (
        title
      )}
      <div id={id} hidden={collapsible && closed}>
        {children}
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </li>
  )
}

export function HtmlRepeatingGroup({
  rows,
  canAdd,
  canRemove,
  canDuplicate = canAdd,
  onAdd,
  onRemove,
  onDuplicate,
  onMove,
  disabled,
  renderRow,
  label,
  limitsText,
  addLabel,
  itemLabel,
  emptyText,
  collapsible,
  className,
}: RepeatingGroupSlotProps) {
  const { t } = useFormsTranslation()
  const { Button } = useUi()
  const labelId = React.useId()
  const list = React.useRef<HTMLOListElement>(null)
  const add = React.useRef<HTMLDivElement>(null)
  const [status, setStatus] = React.useState("")
  const [target, setTarget] = React.useState<{ index: number; action?: string } | null>(null)
  React.useEffect(() => {
    if (!target) return
    const row = list.current?.children[target.index]
    const selector = target.action
      ? `[data-move="${target.action}"]:enabled`
      : "input:enabled:not([type=hidden]), select:enabled, textarea:enabled, [role=combobox]"
    const field = row?.querySelector<HTMLElement>(selector)
    const fallback = row?.querySelector<HTMLElement>("button:enabled") ?? add.current?.querySelector("button")
    if (field && !field.closest("[hidden]")) field.focus()
    else fallback?.focus()
  }, [target])

  function added(index: number) {
    setTarget({ index })
    setStatus(t("repeat_added", { index: index + 1 }))
  }
  return (
    <div role="group" aria-labelledby={label ? labelId : undefined} className={className}>
      {label && <div id={labelId}>{label}</div>}
      {limitsText && <small>{limitsText}</small>}
      {!rows.length && <p>{emptyText ?? t("repeat_empty")}</p>}
      <ol ref={list} className="grid gap-3">
        {rows.map(({ key }, index) => {
          const position = { index: index + 1 }
          const title = itemLabel ? itemLabel(index) : t("repeat_item", position)
          return (
            <Row
              key={key}
              title={collapsible ? (title ?? t("repeat_item", position)) : title}
              collapsible={collapsible}
              actions={
                <>
                  {onMove &&
                    (["up", "down"] as const).map((direction) => {
                      const to = index + (direction === "up" ? -1 : 1)
                      return (
                        <Button
                          key={direction}
                          type="button"
                          color="secondary"
                          size="sm"
                          data-move={direction}
                          disabled={disabled || to < 0 || to >= rows.length}
                          onClick={() => {
                            setTarget({ index: to, action: direction })
                            setStatus(t("repeat_moved", { index: to + 1 }))
                            onMove(index, to)
                          }}
                        >
                          {t(`repeat_${direction}`, position)}
                        </Button>
                      )
                    })}
                  {onDuplicate && (
                    <Button
                      type="button"
                      color="secondary"
                      size="sm"
                      disabled={disabled || !canDuplicate}
                      onClick={() => {
                        added(index + 1)
                        onDuplicate(index)
                      }}
                    >
                      {t("repeat_duplicate", position)}
                    </Button>
                  )}
                  <Button
                    type="button"
                    color="danger"
                    size="sm"
                    disabled={disabled || !canRemove}
                    onClick={() => {
                      setTarget({ index: Math.min(index, rows.length - 2) })
                      setStatus(t("repeat_removed", position))
                      onRemove(index)
                    }}
                  >
                    {t("repeat_remove", position)}
                  </Button>
                </>
              }
            >
              {renderRow(index)}
            </Row>
          )
        })}
      </ol>
      <div ref={add}>
        <Button
          type="button"
          color="secondary"
          disabled={disabled || !canAdd}
          onClick={() => {
            added(rows.length)
            onAdd()
          }}
        >
          {addLabel ?? t("repeat_add")}
        </Button>
      </div>
      <span role="status" className="sr-only">
        {status}
      </span>
    </div>
  )
}
