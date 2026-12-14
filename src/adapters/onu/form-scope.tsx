"use client"

import type * as React from "react"
import { FormScope } from "@javaabu/onu"
import type { FormSlotProps } from "../../core/adapter"

export function OnuForm({ className, ...props }: FormSlotProps): React.JSX.Element {
  return (
    <FormScope
      disableWhileProcessing={false}
      summary={false}
      focusOnError={false}
      data-slot="form"
      className={["gap-6 grid", className].filter(Boolean).join(" ")}
      {...props}
    />
  )
}
