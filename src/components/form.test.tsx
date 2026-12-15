import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"

import { Form } from "./form"
import { Text } from "./inputs"

describe("resetOnSuccess", () => {
  it("leaves fields it doesn't list alone after it changes from true to a list", async () => {
    function Page() {
      const [names, setNames] = React.useState<boolean | string[]>(true)
      return (
        <Form action="/x" resetOnSuccess={names} onSubmit={async () => {}} onSuccess={() => setNames(["a"])}>
          <Text name="a" default="" />
          <Text name="b" default="" />
          <button type="submit">go</button>
        </Form>
      )
    }
    render(<Page />)
    const submit = async () => {
      fireEvent.click(screen.getByText("go"))
      await act(async () => {})
    }
    fireEvent.change(screen.getByLabelText("B"), { target: { value: "ފުރަތަމަ" } })
    await submit()
    expect(screen.getByLabelText("B")).toHaveValue("")
    fireEvent.change(screen.getByLabelText("A"), { target: { value: "a" } })
    fireEvent.change(screen.getByLabelText("B"), { target: { value: "ދެވަނަ" } })
    await submit()
    expect(screen.getByLabelText("A")).toHaveValue("")
    expect(screen.getByLabelText("B")).toHaveValue("ދެވަނަ")
  })
})

it("includes only the submit button that triggered a custom submission", async () => {
  const submit = vi.fn()
  render(
    <Form action="/x" onSubmit={submit}>
      <button name="action" value="draft">
        ޑްރާފްޓް
      </button>
      <button name="action" value="publish">
        Publish
      </button>
    </Form>,
  )
  await act(async () => {
    fireEvent.click(screen.getByText("ޑްރާފްޓް"))
  })
  expect(submit).toHaveBeenCalledWith(expect.objectContaining({ action: "draft" }), expect.anything())
})

it("restores lost focus after processing without stealing focus from another control", () => {
  const ui = (processing: boolean) => (
    <>
      <Form action="/x" processing={processing}>
        <Text name="a" label="ނަން" />
      </Form>
      <button>Outside</button>
    </>
  )
  const { rerender } = render(ui(false))
  const input = screen.getByLabelText("ނަން")
  input.focus()
  rerender(ui(true))
  input.blur()
  rerender(ui(false))
  expect(input).toHaveFocus()
  rerender(ui(true))
  const outside = screen.getByText("Outside")
  outside.focus()
  rerender(ui(false))
  expect(outside).toHaveFocus()
})
