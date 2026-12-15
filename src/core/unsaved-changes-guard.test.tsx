import * as React from "react"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { useUnsavedChangesGuard } from "./unsaved-changes-guard"

describe("useUnsavedChangesGuard", () => {
  function Guarded({ dirty, onLeave }: { dirty: boolean; onLeave: (ok: boolean) => void }) {
    const { confirmLeave, guard, dialog } = useUnsavedChangesGuard(dirty, { interceptLinks: false })
    return (
      <>
        <button type="button" onClick={() => void confirmLeave().then(onLeave)}>
          Go
        </button>
        <button type="button" onClick={() => guard(() => onLeave(true))}>
          Guarded
        </button>
        <a href="/elsewhere">elsewhere</a>
        {dialog}
      </>
    )
  }

  it("resolves straight away when clean", async () => {
    const onLeave = vi.fn()
    render(<Guarded dirty={false} onLeave={onLeave} />)
    await userEvent.click(screen.getByRole("button", { name: "Go" }))
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(true))
  })

  it("asks when dirty; Escape means stay, and focus returns", async () => {
    const onLeave = vi.fn()
    render(<Guarded dirty onLeave={onLeave} />)
    const go = screen.getByRole("button", { name: "Go" })
    await userEvent.click(go)
    await screen.findByRole("alertdialog")
    fireEvent(screen.getByRole("alertdialog"), new Event("cancel", { cancelable: true }))
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(false))
    await waitFor(() => expect(go).toHaveFocus())
    await userEvent.click(screen.getByRole("button", { name: "Guarded" }))
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Leave" }))
    await waitFor(() => expect(onLeave).toHaveBeenCalledWith(true))
  })

  it("lets modified clicks, new tabs, downloads, other origins and in-page anchors through", async () => {
    function Links() {
      const { dialog } = useUnsavedChangesGuard(true)
      return (
        <>
          <a href="/a">plain</a>
          <a href="/b" target="_blank">
            tab
          </a>
          <a href="/c" download>
            dl
          </a>
          <a href="https://example.com/x">ext</a>
          <a href="#section">anchor</a>
          <a href="#/pages/users">route</a>
          <a href="#!/pages/roles">bang route</a>
          <div data-unsaved-guard-ignore="">
            <a href="/d">ignored</a>
          </div>
          {dialog}
        </>
      )
    }
    render(<Links />)
    const prevent = (e: Event) => e.preventDefault()
    document.addEventListener("click", prevent)
    for (const name of ["tab", "dl", "ext", "anchor", "ignored"]) {
      fireEvent.click(screen.getByRole("link", { name }))
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    }
    fireEvent.click(screen.getByRole("link", { name: "plain" }), { ctrlKey: true })
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("link", { name: "plain" }))
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument()
    document.removeEventListener("click", prevent)
  })

  it.each(["route", "bang route"])("treats hash-router links (%s) as navigation", async (name) => {
    function Links() {
      const { dialog } = useUnsavedChangesGuard(true)
      return (
        <>
          <a href="#/pages/users">route</a>
          <a href="#!/pages/roles">bang route</a>
          {dialog}
        </>
      )
    }
    render(<Links />)
    fireEvent.click(screen.getByRole("link", { name }))
    expect(await screen.findByRole("alertdialog")).toBeInTheDocument()
  })

  /** A stand-in for the Navigation API (jsdom has none). */
  function fakeNavigation() {
    const navigation = Object.assign(new EventTarget(), { traverseTo: vi.fn(() => ({ finished: Promise.resolve() })) })
    Object.defineProperty(window, "navigation", { value: navigation, configurable: true })
    const traverse = (url: string, key = "k1") => {
      const event = Object.assign(new Event("navigate", { cancelable: true }), {
        navigationType: "traverse",
        destination: { url, key },
      })
      navigation.dispatchEvent(event)
      return event
    }
    return { navigation, traverse, restore: () => delete (window as { navigation?: unknown }).navigation }
  }

  it("asks before Back leaves the page, and completes the move on Leave", async () => {
    const { navigation, traverse, restore } = fakeNavigation()
    render(<Guarded dirty onLeave={() => {}} />)
    navigation.traverseTo.mockImplementation(() => {
      expect(traverse("#/pages/users", "k2").defaultPrevented).toBe(false)
      return { finished: Promise.resolve() }
    })
    let back!: Event
    act(() => {
      back = traverse("/list")
    })
    expect(back.defaultPrevented).toBe(true)
    const dialog = await screen.findByRole("alertdialog")
    await userEvent.click(within(dialog).getByRole("button", { name: "Stay on page" }))
    expect(navigation.traverseTo).not.toHaveBeenCalled()
    act(() => {
      traverse("#/pages/users", "k2")
    })
    await userEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Leave" }))
    expect(navigation.traverseTo).toHaveBeenCalledWith("k2")
    // A subsequent Back still needs confirmation if the page stayed mounted.
    act(() => {
      expect(traverse("/list").defaultPrevented).toBe(true)
    })
    restore()
  })

  it("lets Back between in-page anchors, and Back while clean, through", () => {
    const { traverse, restore } = fakeNavigation()
    const { rerender } = render(<Guarded dirty onLeave={() => {}} />)
    expect(traverse(`${window.location.pathname}#details`).defaultPrevented).toBe(false)
    rerender(<Guarded dirty={false} onLeave={() => {}} />)
    expect(traverse("/list").defaultPrevented).toBe(false)
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    restore()
  })
})
