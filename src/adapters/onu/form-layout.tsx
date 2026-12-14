"use client"

import type * as React from "react"
import { cn } from "@javaabu/onu"
import type { FormSlotProps } from "../../core/adapter"

export function OnuFormLayout({
  processing: _processing,
  disabled: _disabled,
  errors: _errors,
  className,
  ...props
}: FormSlotProps): React.JSX.Element {
  return <div {...props} data-slot="form" className={cn("gap-6 grid", className)} />
}
