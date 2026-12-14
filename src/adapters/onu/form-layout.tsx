"use client"

import * as React from "react"
import { cn } from "@javaabu/onu"
import type { FormSlotProps } from "../../core/adapter"

export const OnuFormLayout = React.forwardRef<HTMLDivElement, FormSlotProps>(function OnuFormLayout(
  { processing: _processing, disabled: _disabled, errors: _errors, className, ...props },
  ref,
) {
  const layout = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => layout.current!, [])
  // One bubbling request opens all enclosing Onu fieldsets and repeating rows.
  React.useEffect(() => {
    const node = layout.current!
    function reveal(event: Event) {
      event.target?.dispatchEvent(new CustomEvent("onu:reveal", { bubbles: true }))
    }
    node.addEventListener("forms:reveal", reveal)
    return () => node.removeEventListener("forms:reveal", reveal)
  }, [])
  return <div {...props} ref={layout} data-slot="form" className={cn("gap-6 grid", className)} />
})
