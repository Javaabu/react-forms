"use client"

import * as React from "react"
import { Link as InertiaLink, Form as InertiaForm, usePage } from "@inertiajs/react"

import { defineAdapter, type LinkSlotProps } from "../core/adapter"
import type { FormsRouter } from "../core/router"

type InertiaProps = React.ComponentProps<typeof import("@inertiajs/react").Form>
type InertiaOptions = Pick<
  InertiaProps,
  Extract<
    keyof InertiaProps,
    | "onStart"
    | "onFinish"
    | "onCancel"
    | "onBefore"
    | "onFlash"
    | "onCancelToken"
    | "onHttpException"
    | "onNetworkError"
    | "onSubmitComplete"
    | "resetOnError"
    | "setDefaultsOnSuccess"
    | "validateFiles"
    | "withAllErrors"
    | "showProgress"
    | "headers"
    | "transform"
    | "validationTimeout"
    | "optimistic"
    | "invalidateCacheTags"
    | "cancelOnUnmount"
    | "queryStringArrayFormat"
    | "component"
    | "instant"
  >
>
declare module "../components/form" {
  interface RouterFormOptions extends InertiaOptions {
    only?: string[]
  }
}

/**
 * Submits forms as Inertia visits, and reads validation errors (every error bag)
 * and old input from the page props:
 *
 * ```tsx
 * <FormsProvider ui={onu} router={inertia}>
 * ```
 *
 * - The visit sends the form's `FormData`, so files upload and `_method` spoofing
 *   works as with a native submit. `GET` forms visit the URL with the fields in the query.
 * - `preserveState` defaults to `"errors"`: a failed submit keeps what the user typed.
 * - Old input comes from an `old` shared prop, when you share one.
 */
export const inertia: FormsRouter = {
  name: "inertia",
  Form: InertiaForm as FormsRouter["Form"],
  usePageErrors: () => (usePage().props as { errors?: unknown }).errors,
  useOldInput: () => (usePage().props as { old?: Record<string, unknown> | null }).old ?? undefined,
  useUrl: () => usePage().url,
}

function Link({ href, ...props }: LinkSlotProps) {
  // External links and downloads stay plain anchors.
  const external = /^[a-z][a-z\d+.-]*:/i.test(href) || props.target === "_blank" || props.download !== undefined
  if (external || !href || href.startsWith("#")) return <a href={href} {...props} />
  return <InertiaLink href={href} {...(props as Omit<React.ComponentProps<typeof InertiaLink>, "href">)} />
}

/**
 * Inertia's `<Link>` for the `Link` slot, so links inside components (tabs,
 * pagination, link buttons of the HTML adapter) navigate without a full reload:
 * `ui={mergeAdapters(onu, inertiaLinks)}`.
 */
export const inertiaLinks = defineAdapter({ name: "inertia-links", components: { Link } })
