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
