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

it("keeps a controlled selection loaded together with its parent", () => {
  const onValueChange = vi.fn()
  const props = { onValueChange, initialOptions: [{ value: "1", label: "މާލެ" }] }
  const { rerender } = render(<ApiSelect {...props} parentValue={null} value={null} />)
  rerender(<ApiSelect {...props} parentValue="K" value="1" />)
  expect(screen.getByRole("combobox")).toHaveTextContent("މާލެ")
  rerender(<ApiSelect {...props} parentValue="S" value="2" />)
  expect(onValueChange).not.toHaveBeenCalled()
})

it("retains values set before the parent arrives and clears stale multiple selections", () => {
  const onValueChange = vi.fn()
  const props = { multiple: true, onValueChange, initialOptions: [{ value: "1", label: "މާލެ" }] } as const
  const { rerender } = render(<ApiSelect {...props} parentValue={undefined} value={["1"]} />)
  rerender(<ApiSelect {...props} parentValue="K" value={["1"]} />)
  expect(onValueChange).not.toHaveBeenCalled()
  rerender(<ApiSelect {...props} parentValue="S" value={["1"]} />)
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith([], [])
})

it("keeps an uncontrolled default through parent loading and never restores it after clearing", () => {
  const onValueChange = vi.fn()
  const props = { defaultValue: "1", onValueChange, initialOptions: [{ value: "1", label: "މާލެ" }] }
  const { rerender } = render(<ApiSelect {...props} parentValue={null} />)
  rerender(<ApiSelect {...props} parentValue="K" />)
  expect(screen.getByRole("combobox")).toHaveTextContent("މާލެ")
  expect(onValueChange).not.toHaveBeenCalled()
  rerender(<ApiSelect {...props} parentValue="S" />)
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null)
  expect(screen.getByRole("combobox")).not.toHaveTextContent("މާލެ")
  rerender(<ApiSelect {...props} parentValue="K" />)
  expect(screen.getByRole("combobox")).not.toHaveTextContent("މާލެ")
})
