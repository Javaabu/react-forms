"use client"

import * as React from "react"
import type { SaveBarSlotProps } from "../../core/adapter"
import { useUi } from "../../core/provider"
import { useFormsTranslation } from "../../core/strings"

export function HtmlSaveBar({
  children,
  layout = "responsive",
  changes,
  saving,
  disabled,
  guard,
  target,
  forceVisible,
  status,
  title,
  saveLabel,
  discardLabel,
  successMessage,
  errorMessage,
  onDiscard,
}: SaveBarSlotProps) {
  const { t } = useFormsTranslation()
  const { Button } = useUi()
  const dirty = changes.length > 0
  const anchor = React.useRef<HTMLSpanElement>(null)
  const [floating, setFloating] = React.useState(false)
  React.useEffect(() => {
    if (!dirty || saving || !guard) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty, saving, guard])
  React.useEffect(() => {
    if (layout !== "floating" || forceVisible || typeof IntersectionObserver === "undefined") return
    const button =
      target?.current ??
      anchor.current?.closest("form")?.querySelector('button[type="submit"], button:not([type]), input[type="submit"]')
    if (!button) return
    const observer = new IntersectionObserver(([entry]) => setFloating(!entry?.isIntersecting))
    observer.observe(button)
    return () => observer.disconnect()
  }, [layout, target, forceVisible])
  const save = (
    <Button type="submit" color="primary" disabled={disabled || saving || !dirty} loading={saving}>
      {saveLabel ?? t("save_action")}
    </Button>
  )
  if (layout === "floating")
    return (
      <>
        {children}
        <span ref={anchor}>
          {(forceVisible || floating) && (
            <span data-slot="save-bar" data-layout={layout} className="fixed bottom-4 end-4">
              {save}
            </span>
          )}
        </span>
      </>
    )
  const bar = (
    <aside
      data-slot="save-bar"
      data-layout={layout}
      aria-label={t("save_title")}
      className={
        layout === "bottom"
          ? "sticky bottom-0 bg-background"
          : layout === "side"
            ? "sticky top-4"
            : "sticky bottom-0 bg-background lg:bottom-auto lg:top-4"
      }
    >
      <div aria-live="polite">
        <strong>{dirty ? (title ?? t("save_title")) : t("autosave_idle")}</strong>
        {dirty && (
          <ul>
            {changes.map(({ key, field, value, description }) => (
              <li key={key}>
                {description ?? (value ? t("save_to", { field, value }) : t("save_cleared", { field }))}
              </li>
            ))}
          </ul>
        )}
        {!dirty && status === "success" && (successMessage ?? t("autosave_saved"))}
        {status === "error" && <p role="alert">{errorMessage ?? t("autosave_error")}</p>}
      </div>
      <div className="flex gap-2">
        <Button type="button" color="light" disabled={!dirty || disabled || saving} onClick={onDiscard}>
          {discardLabel ?? t("save_discard")}
        </Button>
        {save}
      </div>
    </aside>
  )
  if (layout === "bottom")
    return (
      <>
        {children}
        {bar}
      </>
    )
  return (
    <div
      className={
        layout === "side"
          ? "grid gap-6 grid-cols-[minmax(0,1fr)_18rem] items-start"
          : "grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start"
      }
    >
      <div className="grid min-w-0 gap-6">{children}</div>
      {bar}
    </div>
  )
}
