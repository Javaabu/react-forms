"use client"

import * as React from "react"

import type { NumberSlotProps } from "../core/adapter"
import { roundNumber } from "../core/number"

/** Preserve the typed text while it represents the field value, then display the resolved number on blur. */
export function useNativeNumber({ value, onValueChange, decimals, step }: NumberSlotProps) {
  const [draft, setDraft] = React.useState<{ text: string; value: number | null } | null>(null)
  if (draft && draft.value !== value) setDraft(null)

  return {
    step: step ?? (decimals !== undefined ? 1 / 10 ** decimals : "any"),
    value: draft?.text ?? String(value ?? ""),
    onBlur: () => setDraft(null),
    onChange(event: React.ChangeEvent<HTMLInputElement>) {
      const text = event.target.value
      const n = text === "" ? null : Number(text)
      if (n !== null && !Number.isFinite(n)) {
        setDraft({ text, value })
        return
      }
      setDraft({ text, value: roundNumber(n, decimals) })
      onValueChange(n)
    },
  }
}
