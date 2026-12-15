"use client"

import * as React from "react"

import { useUi } from "./provider"

export interface UnsavedChangesGuardOptions {
  /** Show the browser's own "Leave site?" warning on close/reload. Default `true`. */
  beforeUnload?: boolean
  /**
   * Ask before following same-origin links anywhere on the page (works with
   * router links too: the click is replayed after the user confirms). Default `true`.
   * Mark links to skip with `data-unsaved-guard-ignore`.
   */
  interceptLinks?: boolean
  /**
   * Ask before the browser's Back/Forward buttons leave the page (also between
   * hash-router routes). Uses the Navigation API; where a browser lacks it, or
   * will not let the move be cancelled, Back is not guarded. Default `true`.
   */
  interceptHistory?: boolean
  /** Dialog text. Defaults to "You have unsaved changes. Leave anyway?". */
  message?: React.ReactNode
  title?: React.ReactNode
}

export interface UnsavedChangesGuard {
  /**
   * Resolves `true` when it is fine to leave: nothing is dirty, or the user
   * chose "Leave". Call it from your router's before-navigation hook.
   */
  confirmLeave: () => Promise<boolean>
  /** Runs `proceed` straight away when clean, or after the user confirms leaving. */
  guard: (proceed: () => void) => void
  /** The confirmation dialog. Render it once. */
  dialog: React.ReactElement
}

/**
 * Whether a fragment is a hash-router route (`#/users`, `#!/users`) rather
 * than an in-page anchor (`#section`).
 */
function isHashRoute(hash: string) {
  return /^#!?\//.test(hash)
}

/** Whether moving from `from` to `to` stays on the same page (only an in-page anchor changes). */
function isSamePage(from: URL | Location, to: URL | Location) {
  if (from.origin !== to.origin || from.pathname !== to.pathname || from.search !== to.search) return false
  if (isHashRoute(from.hash) || isHashRoute(to.hash)) return from.hash === to.hash
  return true
}

/** The bits of the Navigation API the guard uses (not yet in every TS DOM lib). */
interface NavigateEventLike extends Event {
  navigationType: "push" | "replace" | "reload" | "traverse"
  destination: { url: string; key: string }
}
interface NavigationLike extends EventTarget {
  traverseTo: (key: string) => { finished?: Promise<unknown> }
}

function getNavigation(): NavigationLike | undefined {
  return typeof window === "undefined" ? undefined : (window as { navigation?: NavigationLike }).navigation
}

function isGuardedLink(event: MouseEvent): HTMLAnchorElement | null {
  if (event.defaultPrevented || event.button !== 0) return null
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null
  const anchor = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
  if (!anchor || anchor.hasAttribute("download") || anchor.closest("[data-unsaved-guard-ignore]")) return null
  if (anchor.target && anchor.target !== "_self") return null
  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin) return null // the browser's beforeunload prompt covers these
  const here = window.location
  // In-page anchors (`#section`) stay; hash-router routes (`#/users`) leave.
  if (url.hash && isSamePage(here, url)) return null
  return anchor
}

// Several dirty forms may share the document. One confirmed navigation
// must pass every listener without prompting again on replay.
let replayingLink: HTMLAnchorElement | null = null
let traversalKey: string | null = null
let confirmedVisit = false

/**
 * Warns before leaving a page with unsaved changes: the browser's own
 * prompt on close/reload, and "You have unsaved changes. Leave anyway?" for
 * in-app navigation (link clicks, including hash-router links such as
 * `#/users`, Back/Forward, or your router via `confirmLeave`).
 * No warning once `dirty` is false (saved or discarded).
 */
export function useUnsavedChangesGuard(
  dirty: boolean,
  {
    beforeUnload = true,
    interceptLinks = true,
    interceptHistory = true,
    message,
    title,
  }: UnsavedChangesGuardOptions = {},
): UnsavedChangesGuard {
  const { UnsavedChangesDialog } = useUi()
  const [open, setOpen] = React.useState(false)
  const resolver = React.useRef<((leave: boolean) => void) | null>(null)
  const dirtyRef = React.useRef(dirty)

  if (!dirty && open) setOpen(false)

  React.useLayoutEffect(() => {
    dirtyRef.current = dirty
    return () => {
      resolver.current?.(false)
      resolver.current = null
    }
  }, [dirty])

  const confirmLeave = React.useCallback(() => {
    if (!dirtyRef.current) return Promise.resolve(true)
    resolver.current?.(false)
    setOpen(true)
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve
    })
  }, [])

  const settle = React.useCallback((leave: boolean) => {
    setOpen(false)
    if (leave) {
      // Suppress the unload prompt for this visit only. A router can cancel
      // or finish in place, leaving this same dirty form mounted.
      confirmedVisit = true
      setTimeout(() => {
        confirmedVisit = false
      }, 0)
    }
    resolver.current?.(leave)
    resolver.current = null
  }, [])

  const guard = React.useCallback(
    (proceed: () => void) => {
      void confirmLeave().then((leave) => leave && proceed())
    },
    [confirmLeave],
  )

  React.useLayoutEffect(() => {
    if (!dirty || !beforeUnload) return
    const handler = (event: BeforeUnloadEvent) => {
      if (confirmedVisit || traversalKey !== null) return
      event.preventDefault()
      event.returnValue = ""
    }
    window.addEventListener("beforeunload", handler)
    return () => window.removeEventListener("beforeunload", handler)
  }, [dirty, beforeUnload])

  React.useLayoutEffect(() => {
    if (!dirty || !interceptLinks) return
    const handler = (event: MouseEvent) => {
      const anchor = isGuardedLink(event)
      if (!anchor || anchor === replayingLink) return
      event.preventDefault()
      event.stopPropagation()
      guard(() => {
        replayingLink = anchor
        try {
          anchor.click()
        } finally {
          replayingLink = null
        }
      })
    }
    document.addEventListener("click", handler, true)
    return () => document.removeEventListener("click", handler, true)
  }, [dirty, interceptLinks, guard])

  // Back/Forward. `popstate` fires after the move, and routers handle it before
  // a page-level listener can (window listeners run in registration order), so
  // the guard uses the Navigation API's `navigate` event instead, which fires
  // first and can be cancelled. "Leave" then repeats the move.
  React.useLayoutEffect(() => {
    const navigation = getNavigation()
    if (!dirty || !interceptHistory || !navigation) return
    const onNavigate = (event: NavigateEventLike) => {
      if (event.defaultPrevented || event.navigationType !== "traverse" || !event.cancelable) return
      const destination = event.destination
      if (traversalKey === destination.key) return
      if (isSamePage(window.location, new URL(destination.url, window.location.href))) return // in-page anchor
      event.preventDefault()
      guard(() => {
        traversalKey = destination.key
        const reset = () => {
          traversalKey = null
        }
        const { finished } = navigation.traverseTo(destination.key)
        if (finished) void finished.then(reset, reset)
        else reset()
      })
    }
    navigation.addEventListener("navigate", onNavigate as EventListener)
    return () => navigation.removeEventListener("navigate", onNavigate as EventListener)
  }, [dirty, interceptHistory, guard])

  const dialog = (
    <UnsavedChangesDialog
      open={open}
      title={title}
      message={message}
      onStay={() => settle(false)}
      onLeave={() => settle(true)}
    />
  )
  return { confirmLeave, guard, dialog }
}
