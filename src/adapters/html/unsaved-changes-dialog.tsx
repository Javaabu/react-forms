"use client"

import * as React from "react"
import type { UnsavedChangesDialogSlotProps } from "../../core/adapter"
import { useUi } from "../../core/provider"
import { useFormsTranslation } from "../../core/strings"

export function HtmlUnsavedChangesDialog({ open, onStay, onLeave, title, message }: UnsavedChangesDialogSlotProps) {
  const { t } = useFormsTranslation()
  const { Button } = useUi()
  const ref = React.useRef<HTMLDialogElement>(null)
  const id = React.useId()
  React.useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    const previous = document.activeElement
    if (typeof dialog.showModal === "function") dialog.showModal()
    else dialog.setAttribute("open", "")
    dialog.querySelector("button")?.focus()
    return () => {
      dialog.close?.()
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [open])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      role="alertdialog"
      aria-labelledby={id}
      aria-describedby={id + "-message"}
      className="m-auto max-w-md rounded-lg bg-background p-6 text-foreground backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault()
        onStay()
      }}
    >
      <h2 id={id} className="font-semibold">
        {title ?? t("leave_title")}
      </h2>
      <p id={id + "-message"} className="my-4">
        {message ?? t("leave_message")}
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" color="light" onClick={onStay}>
          {t("leave_stay")}
        </Button>
        <Button type="button" color="danger" onClick={onLeave}>
          {t("leave_action")}
        </Button>
      </div>
    </dialog>
  )
}
