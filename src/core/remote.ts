"use client"

import * as React from "react"

import { fetchApiOptions } from "./api-options"
import type { RemoteOptions, SelectOption } from "./adapter"

export interface RemoteOptionsState {
  options: SelectOption[]
  loading: boolean
  error: boolean
}

/**
 * Searches a `Select2 isAjax` endpoint, for adapters without their own async select:
 * `GET url?filter[search]=<query>&fields=id,name` (debounced), reading a JSON list
 * or a resource collection's `data`.
 */
export function useRemoteOptions(remote: RemoteOptions | undefined, query: string, delay = 250): RemoteOptionsState {
  const [state, setState] = React.useState<RemoteOptionsState>({ options: [], loading: false, error: false })
  const active = !!remote && query.length >= (remote.minChars ?? 0)
  const key = remote ? JSON.stringify([remote.url, remote.searchParam, remote.params, remote.dependsOn, query]) : ""

  React.useEffect(() => {
    if (!remote || !active) return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, loading: true, error: false }))
      fetchApiOptions(
        { ...remote, headers: { "X-Requested-With": "XMLHttpRequest" }, credentials: "same-origin" },
        query,
        1,
        controller.signal,
      )
        .then(({ options }) => {
          setState({
            options,
            loading: false,
            error: false,
          })
        })
        .catch((error: unknown) => {
          if ((error as Error).name === "AbortError") return
          setState({ options: [], loading: false, error: true })
        })
    }, delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // `key` stands for `remote` and `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active, delay])

  return active ? state : { options: [], loading: false, error: false }
}
