import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { ApiSelect } from "./api-select"

afterEach(() => vi.unstubAllGlobals())

it("resolves selected labels and reloads options when the parent changes", async () => {
  const fetchById = vi.fn(async () => ({ data: { id: 1, name: "މާލެ" } }))
  const fetcher = vi.fn(async () => ({ data: [{ id: 2, name: "Other" }], meta: { current_page: 1, last_page: 1 } }))
  const change = vi.fn()
  const props = { fetchById, fetcher, defaultOpen: true, value: "1", onValueChange: change }
  const { rerender } = render(<ApiSelect {...props} parentValue="K" />)
  expect(await screen.findByText("މާލެ")).toBeInTheDocument()
  expect(fetcher).toHaveBeenCalledWith("", expect.objectContaining({ page: 1, params: { parent_id: "K" } }))
  rerender(<ApiSelect {...props} parentValue="AA" />)
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith("", expect.objectContaining({ params: { parent_id: "AA" } })),
  )
  expect(change).toHaveBeenCalledWith(null, null)
})

it("requests the next Laravel page when the list scrolls to its end", async () => {
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  )
  const fetcher = vi.fn(async (_query: string, { page }: { page: number }) => ({
    data: [{ id: page, name: "Island " + page }],
    meta: { current_page: page, last_page: 2 },
  }))
  render(<ApiSelect defaultOpen fetcher={fetcher} />)
  await screen.findByRole("option", { name: "Island 1" })
  const list = screen.getByRole("listbox")
  Object.defineProperties(list, {
    scrollHeight: { value: 200 },
    clientHeight: { value: 100 },
    scrollTop: { value: 100 },
  })
  fireEvent.scroll(list)
  expect(await screen.findByRole("option", { name: "Island 2" })).toBeInTheDocument()
  fireEvent.scroll(list)
  expect(fetcher).toHaveBeenCalledTimes(2)
})
