"use client"

import * as React from "react"

// Keep the typed state (e.g. select arrays) separate from serialized FormData.
export type SaveValues = Map<string, unknown>
export const SaveValuesContext = React.createContext<{
  readers: Map<string, () => unknown>
  restore?: { version: number; values: SaveValues }
} | null>(null)

export function useSaveValue<T>(key: string, version: number, initial: T) {
  const context = React.useContext(SaveValuesContext)
  const restore = context?.restore
  return restore?.version === version && restore.values.has(key) ? (restore.values.get(key) as T) : initial
}

export function useSaveReader(key: string, read: () => unknown) {
  const readers = React.useContext(SaveValuesContext)?.readers
  React.useLayoutEffect(() => {
    if (!readers) return
    readers.set(key, read)
    return () => {
      readers.delete(key)
    }
  }, [readers, key, read])
}
