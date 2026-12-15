import { act, fireEvent, render, screen } from "@testing-library/react"
import { AutosaveIndicator } from "@javaabu/onu"

import { FormsProvider } from "./provider"
import { Form } from "../components/form"
import { Text } from "../components/inputs"
import { useFormAutosave, type FormAutosaveWatchOptions } from "./use-form-autosave"

function Draft({ onSave }: Pick<FormAutosaveWatchOptions, "onSave">) {
  const draft = useFormAutosave({ fields: ["title", "tags[]"], delay: 100, onSave })
  return <AutosaveIndicator {...draft} />
}

function setup(onSave = vi.fn()) {
  const submit = vi.fn()
  const { container, unmount } = render(
    <Form model={{ title: "ސުރުޚީ" }} onSubmit={submit}>
      <Text name="title" />
      <input name="tags[]" defaultValue="a" />
      <input name="tags[]" defaultValue="b" />
      <input name="private" />
      <Draft onSave={onSave} />
    </Form>,
  )
  const edit = (value: string) => fireEvent.change(screen.getByLabelText("Title"), { target: { value } })
  return { edit, submit, onSave, unmount, form: container.querySelector("form")! }
}

async function tick(ms = 100) {
  await act(async () => {
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(ms)
  })
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

it("debounces selected fields, preserves repeated names and leaves submit alone", async () => {
  const { edit, onSave, submit, form } = setup()
  fireEvent.input(form.querySelector("input[name=private]")!, { target: { value: "secret" } })
  await tick()
  expect(onSave).not.toHaveBeenCalled()
  edit("ހ")
  await tick(50)
  edit("ހަބަރު")
  await tick(99)
  expect(onSave).not.toHaveBeenCalled()
  await tick(1)
  expect(onSave).toHaveBeenCalledTimes(1)
  expect([...onSave.mock.calls[0]![0]]).toEqual([
    ["title", "ހަބަރު"],
    ["tags[]", "a"],
    ["tags[]", "b"],
  ])
  expect(screen.getByText("Saved just now")).toBeInTheDocument()
  expect(submit).not.toHaveBeenCalled()
})

it("retries a failed draft through Onu", async () => {
  const { edit, onSave } = setup(vi.fn().mockRejectedValueOnce(new Error()))
  edit("Changed")
  await tick()
  fireEvent.click(screen.getByRole("button", { name: "Retry" }))
  await tick()
  expect(onSave).toHaveBeenCalledTimes(2)
  expect(screen.getByText("Saved just now")).toBeInTheDocument()
})

it("serializes writes including a revert during an outstanding request", async () => {
  let resolve!: () => void
  const { edit, onSave } = setup(
    vi.fn().mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done
        }),
    ),
  )
  edit("Changed")
  await tick()
  edit("ސުރުޚީ")
  await tick()
  expect(onSave).toHaveBeenCalledTimes(1)
  resolve()
  await tick()
  expect(onSave.mock.calls[1]![0].get("title")).toBe("ސުރުޚީ")
})

it("cancels queued edits on reset and unmount", async () => {
  const { edit, onSave, form, unmount } = setup()
  edit("Changed")
  await tick(50)
  fireEvent.reset(form)
  await tick()
  edit("Again")
  await tick(50)
  unmount()
  await tick()
  expect(onSave).not.toHaveBeenCalled()
})

it("aborts an active draft on reset and ignores late completion", async () => {
  let resolve!: () => void
  const { edit, onSave, form } = setup(
    vi.fn().mockImplementationOnce(
      () =>
        new Promise<void>((done) => {
          resolve = done
        }),
    ),
  )
  edit("Changed")
  await tick()
  const signal = onSave.mock.calls[0]![1] as AbortSignal
  expect(signal.aborted).toBe(false)
  fireEvent.reset(form)
  expect(signal.aborted).toBe(true)
  resolve()
  await tick()
  expect(screen.getByText("No unsaved changes")).toBeInTheDocument()
  expect(onSave).toHaveBeenCalledTimes(1)
})

describe("Form autosave transport", () => {
  const post = vi.fn<typeof fetch>()
  beforeEach(() => {
    post.mockReset().mockResolvedValue(new Response(null, { status: 204 }))
    vi.stubGlobal("fetch", post)
  })
  afterEach(() => vi.unstubAllGlobals())

  it("uses the existing Wayfinder action, model, CSRF and form data without a submit", async () => {
    const submit = vi.fn()
    render(
      <FormsProvider csrfToken="token">
        <Form
          autosave
          model={{ id: 7 }}
          action={({ id }: { id: number }) => ({ url: `/articles/${id}`, method: "patch" })}
          onSubmit={submit}
        >
          <Text name="title" />
          <input name="tags[]" defaultValue="a" />
          <input name="tags[]" defaultValue="b" />
          <input type="password" name="secret" defaultValue="private" />
          <input type="file" name="upload" />
        </Form>
      </FormsProvider>,
    )
    await tick(1000)
    expect(post).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "ސުރުޚީ" } })
    await tick(999)
    expect(post).not.toHaveBeenCalled()
    await tick(1)
    expect(post).toHaveBeenCalledTimes(1)
    const [url, request] = post.mock.calls[0]!
    expect(url).toBe("/articles/7")
    expect(request?.method).toBe("POST")
    expect(request?.headers).toMatchObject({ "X-CSRF-TOKEN": "token" })
    expect([...(request?.body as FormData)]).toEqual([
      ["title", "ސުރުޚީ"],
      ["tags[]", "a"],
      ["tags[]", "b"],
      ["_method", "PATCH"],
      ["_token", "token"],
    ])
    expect(submit).not.toHaveBeenCalled()
  })

  it("posts selected fields to a separate URL and retries a 422", async () => {
    post.mockResolvedValueOnce(new Response(null, { status: 422 }))
    const { container } = render(
      <Form action="/publish" method="patch" autosave={{ action: "/draft", fields: ["title"], delay: 50 }}>
        <Text name="title" />
        <input name="extra" defaultValue="other" />
      </Form>,
    )
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Changed" } })
    await tick(50)
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    await tick()
    expect(post).toHaveBeenCalledTimes(2)
    for (const [url, request] of post.mock.calls) {
      expect(url).toBe("/draft")
      expect([...(request?.body as FormData)]).toEqual([["title", "Changed"]])
    }
    expect(screen.getByText("Saved")).toBeInTheDocument()
    const form = container.querySelector("form")!
    expect(form).toHaveAttribute("action", "/publish")
    expect(new FormData(form).get("_method")).toBe("PATCH")
  })

  it("cancels pending writes when switching records and supports a custom Wayfinder action", async () => {
    const view = (id: number) => (
      <Form
        model={{ id }}
        action="/publish"
        autosave={{ action: ({ id }: { id: number }) => ({ action: `/drafts/${id}?_method=PUT`, method: "post" }) }}
      >
        <Text name="title" />
      </Form>
    )
    const { rerender } = render(view(1))
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "one" } })
    await tick()
    rerender(view(2))
    await tick(1000)
    expect(post).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "two" } })
    await tick(1000)
    expect(post.mock.calls[0]![0]).toBe("/drafts/2")
    expect((post.mock.calls[0]![1]?.body as FormData).get("_method")).toBe("PUT")
  })

  it.each(["get", "delete"])("never sends an automatic %s request", async (method) => {
    render(
      <Form autosave action="/articles/7" method={method}>
        <Text name="title" />
      </Form>,
    )
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Changed" } })
    await tick(1000)
    expect(post).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument()
  })
})
