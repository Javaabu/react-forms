"use client"

import * as React from "react"
import { AsyncSelect, type AsyncSelectProps, type ChoiceOption } from "@javaabu/onu"
import { useFormsTranslation } from "../../core/strings"
import { fetchApiOptions, parseApiItem, requestJson, valueUrlFor, type ApiOptionsSource } from "../../core/api-options"

type DisplayProps<T> = T extends unknown ? Omit<T, "loadOptions"> : never
export type ApiSelectProps<T = unknown> = DisplayProps<AsyncSelectProps> &
  ApiOptionsSource<T> & {
    parentValue?: string | number | null
    parentLabel?: string
    parentParam?: string
    dependsOn?: unknown
    initialOptions?: readonly (string | ChoiceOption)[]
    fetchById?: (id: string, context: { signal: AbortSignal }) => Promise<unknown>
    valueUrl?: string | ((value: string) => string)
  }

export function ApiSelect<T>(props: ApiSelectProps<T>) {
  const {
    url,
    fetcher,
    params,
    method,
    credentials,
    headers,
    valueKey,
    labelKey,
    itemsPath,
    mapOption,
    descriptionKey,
    searchParam,
    pageParam,
    perPageParam,
    perPage,
    parentValue,
    parentLabel,
    parentParam = "parent_id",
    dependsOn,
    initialOptions,
    selectedOptions,
    fetchById,
    valueUrl,
    ...display
  } = props
  const waiting = "parentValue" in props && (parentValue == null || parentValue === "")
  const { t } = useFormsTranslation()
  const source = React.useMemo(
    () => ({
      url,
      fetcher,
      params:
        parentValue == null
          ? params
          : (query: string) => ({
              ...(typeof params === "function" ? params(query) : params),
              [parentParam]: parentValue,
            }),
      method,
      credentials,
      headers,
      valueKey,
      labelKey,
      itemsPath,
      mapOption,
      descriptionKey,
      searchParam,
      pageParam,
      perPageParam,
      perPage,
    }),
    [
      url,
      fetcher,
      params,
      parentValue,
      parentParam,
      method,
      credentials,
      headers,
      valueKey,
      labelKey,
      itemsPath,
      mapOption,
      descriptionKey,
      searchParam,
      pageParam,
      perPageParam,
      perPage,
    ],
  )
  const loadOptions = React.useCallback(
    (query: string, { page, signal }: { page: number; signal: AbortSignal }) =>
      fetchApiOptions(source, query, page, signal),
    [source],
  )
  const dependency = JSON.stringify([dependsOn, waiting ? null : parentValue])
  // The child remounts to discard old search results. Carry an uncontrolled default through
  // the first parent load only, so returning to the original parent never restores a stale value.
  const [initial, setInitial] = React.useState({ dependency, waiting, keepDefault: true })
  if (initial.dependency !== dependency) {
    setInitial({ dependency, waiting, keepDefault: initial.keepDefault && initial.waiting })
  }
  const selection = JSON.stringify(
    display.value !== undefined ? display.value : initial.keepDefault ? (display.defaultValue ?? null) : null,
  )
  const previous = React.useRef({ dependency, selection, waiting })
  React.useEffect(() => {
    const before = previous.current
    previous.current = { dependency, selection, waiting }
    if (before.dependency === dependency || before.waiting) return
    // A controlled edit form may supply both fields together when loading a new record.
    if (display.value !== undefined && (before.selection !== selection || !display.value?.length)) return
    if (display.multiple) display.onValueChange?.([], [])
    else display.onValueChange?.(null, null)
  }, [dependency, display, selection, waiting])
  const [labels, setLabels] = React.useState<ChoiceOption[]>([])
  React.useEffect(() => {
    const controller = new AbortController()

    const value = JSON.parse(selection) as string | string[] | null
    if ((valueUrl || fetchById) && value) {
      const pending: Promise<ChoiceOption | undefined>[] = []
      for (const id of Array.isArray(value) ? value : [value]) {
        if (
          [...(initialOptions ?? []), ...(selectedOptions ?? [])].some(
            (o) => (typeof o === "string" ? o : o.value) === id,
          )
        )
          continue
        pending.push(
          (fetchById
            ? fetchById(id, { signal: controller.signal })
            : requestJson(valueUrlFor(valueUrl!, id), { headers, credentials, signal: controller.signal })
          )
            .then((json) => {
              const label = parseApiItem(json, source)
              return label
            })
            .catch(() => undefined),
        )
      }
      void Promise.all(pending).then((options) => {
        if (!controller.signal.aborted) setLabels(options.filter((option): option is ChoiceOption => !!option))
      })
    }
    return () => controller.abort()
  }, [selection, fetchById, valueUrl, headers, credentials, source, initialOptions, selectedOptions])
  return (
    <AsyncSelect
      key={dependency}
      {...display}
      {...(!initial.keepDefault && { defaultValue: undefined })}
      disabled={display.disabled || waiting}
      placeholder={waiting && parentLabel ? t("select_parent_first", { parent: parentLabel }) : display.placeholder}
      loadOptions={loadOptions}
      selectedOptions={[...(initialOptions ?? []), ...(selectedOptions ?? []), ...labels]}
    />
  )
}
