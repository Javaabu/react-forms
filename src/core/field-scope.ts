"use client"

import * as React from "react"
import { bracketsToDots, nameToId } from "../support/str"
import type { FieldEntry } from "./registry"

/** Row-local binding stays with the row. Only the submitted prefix follows its position. */
export interface FieldScope {
  prefix: string
  nameFormat: "bracket" | "dot"
  disabled: boolean
  fields: Map<symbol, FieldEntry>
  groups: Map<string, () => unknown[]>
}

export const FieldScopeContext = React.createContext<FieldScope | null>(null)

export function scopedName(scope: FieldScope | null, name: string): string {
  if (!scope || !name) return name
  if (scope.nameFormat === "dot") return scope.prefix + "." + bracketsToDots(name) + (name.endsWith("[]") ? "[]" : "")
  return scope.prefix + name.replace(/^[^[]+/, (base) => `[${base}]`)
}

/** The submitted name of a row-relative field. Outside a row this returns the original name. */
export function useScopedFieldName(name: string): string {
  return scopedName(React.useContext(FieldScopeContext), name)
}

export function scopedId(scope: FieldScope | null, id: string | undefined) {
  return scope && id ? `${nameToId(scope.prefix)}-${id}` : id
}
