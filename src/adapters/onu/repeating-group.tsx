"use client"

import type * as React from "react"
import { RepeatingGroup } from "@javaabu/onu"
import type { RepeatingGroupSlotProps } from "../../core/adapter"

export function OnuRepeatingGroup({
  rows,
  renderRow,
  itemLabel,
  ...props
}: RepeatingGroupSlotProps): React.JSX.Element {
  return (
    <RepeatingGroup {...props} items={rows} getKey={(row) => row.key} itemLabel={itemLabel}>
      {({ index }) => renderRow(index)}
    </RepeatingGroup>
  )
}
