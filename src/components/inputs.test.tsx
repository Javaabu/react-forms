import * as React from "react"
import { fireEvent, render, screen } from "@testing-library/react"

import { fd } from "../../test/helpers"
import { FormsProvider } from "../core/provider"
import { Input, Number as NumberField, Text, Url } from "./inputs"

describe("Input", () => {
  it("applies password rules regardless of HTML type casing", () => {
    render(<Input name="secret" type="PASSWORD" model={{ secret: "saved" }} thaana />)
    expect(screen.getByLabelText("Secret")).toHaveValue("")
  })

  it("leaves read-only Thaana text and its keyboard mode alone", () => {
    render(<Text name="name" default="މާލެ" thaana thaanaToggle readOnly />)
    const input = screen.getByLabelText("Name")
    fireEvent.keyDown(input, { key: "a" })
    expect(input).toHaveValue("މާލެ")
    expect(screen.getByRole("button")).toBeDisabled()
  })
})

describe("Url", () => {
  it.each(["localhost:3000", "example.mv:8080/news"])("recognizes a host with a port in %s", (host) => {
    render(<Url name="site" default={host} />)
    const input = screen.getByLabelText("Site")
    fireEvent.blur(input)
    expect(input).toHaveValue("https://" + host)
  })

  it("preserves read-only URLs on blur", () => {
    render(<Url name="site" default="example.mv" readOnly />)
    const input = screen.getByLabelText("Site")
    fireEvent.blur(input)
    expect(input).toHaveValue("example.mv")
  })

  it("reports the added https:// to a controlled parent", () => {
    const seen: string[] = []
    function Page() {
      const [v, setV] = React.useState("example.mv")
      return (
        <Url
          name="site"
          label="ވެބްސައިޓް"
          value={v}
          onChange={(e) => {
            seen.push(e.target.value)
            setV(e.target.value)
          }}
        />
      )
    }
    render(<Page />)
    fireEvent.blur(screen.getByLabelText("ވެބްސައިޓް"))
    expect(screen.getByLabelText("ވެބްސައިޓް")).toHaveValue("https://example.mv")
    expect(seen).toEqual(["https://example.mv"])
  })

  it("adds https:// to an uncontrolled value", () => {
    const { container } = render(
      <form>
        <Url name="site" default="example.mv" />
      </form>,
    )
    fireEvent.blur(screen.getByLabelText("Site"))
    expect(fd(container).get("site")).toBe("https://example.mv")
  })
})

describe("Number precision", () => {
  it("rounds values from a custom adapter before publishing or reporting them", () => {
    const onValueChange = vi.fn()
    render(
      <FormsProvider
        components={{
          Number: ({ value, onValueChange }) => (
            <button type="button" onClick={() => onValueChange(1.236)}>
              {value ?? "އަދަދު"}
            </button>
          ),
        }}
      >
        <NumberField name="amount" decimals={2} onValueChange={onValueChange} />
      </FormsProvider>,
    )
    fireEvent.click(screen.getByRole("button", { name: "އަދަދު" }))
    expect(onValueChange).toHaveBeenCalledWith(1.24)
    expect(screen.getByRole("button")).toHaveTextContent("1.24")
  })
})
