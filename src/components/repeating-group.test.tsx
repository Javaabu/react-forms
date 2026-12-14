import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { fd } from "../../test/helpers"
import { ConditionalWrapper } from "./display"
import { Checkbox, Radio } from "./checkbox"
import { Form } from "./form"
import { Hidden, Text } from "./inputs"
import { RepeatingGroup } from "./repeating-group"
import { Select } from "./select"

function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }))
}

it("keeps the edited field, binding, and errors with each row while submitted positions change", () => {
  const { container } = render(
    <Form
      action="/x"
      focusOnError={false}
      summary
      model={{
        members: [
          { id: 10, name: "A" },
          { id: 20, name: "B" },
        ],
      }}
      old={{ members: [{ name: "އާމިނަތު" }, { name: "Ali" }] }}
      errors={{ "members.0.name": "Invalid name", members: "Check members", other: "Unrelated" }}
    >
      <RepeatingGroup name="members">
        <Hidden name="id" />
        <Text name="name" thaana />
      </RepeatingGroup>
    </Form>,
  )
  const [first, second] = screen.getAllByRole("textbox", { name: "Name" })
  expect(first).toHaveValue("އާމިނަތު")
  expect(second).toHaveValue("Ali")
  expect(first).toHaveAttribute("aria-invalid", "true")
  fireEvent.change(second!, { target: { value: "އަލީ" } })
  click("Move item 2 up")
  expect(first).toHaveAttribute("name", "members[1][name]")
  expect(first).toHaveAttribute("aria-invalid", "true")
  expect(second).toHaveAttribute("id", "members-0-name")
  expect(second).not.toHaveAttribute("aria-invalid")
  expect(fd(container).get("members[0][id]")).toBe("20")
  expect(fd(container).get("members[0][name]")).toBe("އަލީ")
  expect(screen.queryByText("Check members")).not.toBeInTheDocument()
  click("Remove item 1")
  expect(first).toHaveAttribute("name", "members[0][name]")
  expect(first).toHaveAttribute("aria-invalid", "true")
  fireEvent.change(first!, { target: { value: "Amina" } })
  expect(screen.queryByText("Invalid name")).not.toBeInTheDocument()
  expect(screen.getByText(/Unrelated/)).toBeInTheDocument()
})

it("seeds the minimum, enforces limits, and restores the initial rows on a native reset", () => {
  const { container } = render(
    <Form action="/x">
      <RepeatingGroup name="rows" min={1} max={2} defaultItem={() => ({ name: "New" })} duplicatable>
        <Text name="name" />
      </RepeatingGroup>
      <button type="reset">Reset</button>
    </Form>,
  )
  expect(screen.getByRole("textbox")).toHaveValue("New")
  expect(screen.getByText("Remove item 1")).toBeDisabled()
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Changed" } })
  click("Add item")
  expect(fd(container).get("rows[1][name]")).toBe("New")
  expect(screen.getByText("Add item")).toBeDisabled()
  expect(screen.getByText("Duplicate item 1")).toBeDisabled()
  click("Reset")
  expect(screen.getByRole("textbox")).toHaveValue("New")
})

it("duplicates edited rows including nested groups without copying their database IDs", () => {
  const { container } = render(
    <Form action="/x" model={{ houses: [{ id: 123, people: [{ id: 9, name: "Ali" }] }] }}>
      <RepeatingGroup name="houses" duplicatable>
        <Hidden name="id" />
        <RepeatingGroup name="people" addLabel="Add person">
          <Hidden name="id" />
          <Text name="name" />
        </RepeatingGroup>
      </RepeatingGroup>
    </Form>,
  )
  click("Add person")
  fireEvent.change(screen.getAllByRole("textbox")[1]!, { target: { value: "އާމިނަތު" } })
  click("Duplicate item 1")
  expect(fd(container).get("houses[1][people][1][name]")).toBe("އާމިނަތު")
  expect(fd(container).get("houses[1][people][0][id]")).toBe("")
  expect(fd(container).get("houses[1][id]")).toBe("")
  expect(fd(container).get("houses[0][id]")).toBe("123")
  fireEvent.change(screen.getAllByRole("textbox")[3]!, { target: { value: "Amina" } })
  expect(fd(container).get("houses[0][people][1][name]")).toBe("އާމިނަތު")
})

it("passes live values to duplicateItem and keeps selection and radio groups row-local", () => {
  const { container } = render(
    <Form action="/x">
      <RepeatingGroup
        name="rows"
        defaultValue={[{ id: 1, name: "Ali", city: "1", choice: "b", enabled: false }]}
        duplicatable
        duplicateItem={(item) => ({ ...item, id: 2, name: item.name + " copy" })}
      >
        <Hidden name="id" />
        <Text name="name" />
        <Select name="city" options={{ 1: "Malé", 2: "Addu" }} />
        <Checkbox name="enabled" />
        <Radio name="choice" value="a">
          A
        </Radio>
        <Radio name="choice" value="b">
          B
        </Radio>
      </RepeatingGroup>
    </Form>,
  )
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Amina" } })
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } })
  fireEvent.click(screen.getByRole("checkbox"))
  fireEvent.click(screen.getByRole("radio", { name: "A" }))
  click("Duplicate item 1")
  expect(fd(container).get("rows[1][name]")).toBe("Amina copy")
  expect(fd(container).get("rows[1][id]")).toBe("2")
  expect(fd(container).get("rows[1][enabled]")).toBe("1")
  expect(fd(container).get("rows[1][city]")).toBe("2")
  expect(fd(container).get("rows[1][choice]")).toBe("a")
  fireEvent.click(screen.getAllByRole("radio", { name: "B" })[1]!)
  expect(fd(container).get("rows[0][choice]")).toBe("a")
  expect(fd(container).get("rows[1][choice]")).toBe("b")
})

it("disables descendants and omits their values from submission", () => {
  const { container } = render(
    <Form action="/x">
      <RepeatingGroup name="rows" disabled min={1} reorderable={false}>
        <Text name="name" />
        <Hidden name="id" value="1" />
      </RepeatingGroup>
    </Form>,
  )
  expect(screen.getByRole("textbox")).toBeDisabled()
  expect(screen.getByText("Add item")).toBeDisabled()
  expect(screen.queryByText("Move item 1 up")).not.toBeInTheDocument()
  expect(fd(container).has("rows[0][id]")).toBe(false)
})

it("resets only the selected group after submit", async () => {
  const { container } = render(
    <Form action="/x" resetOnSuccess={["rows"]} onSubmit={async () => {}}>
      <Text name="outside" />
      <RepeatingGroup name="rows" defaultValue={[{ name: "initial" }]}>
        <Text name="name" />
      </RepeatingGroup>
      <button type="submit">Save</button>
    </Form>,
  )
  fireEvent.change(screen.getByLabelText("Outside"), { target: { value: "keep" } })
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "change" } })
  click("Add item")
  click("Save")
  await waitFor(() => expect(fd(container).get("rows[0][name]")).toBe("initial"))
  expect(fd(container).has("rows[1][name]")).toBe(false)
  expect(fd(container).get("outside")).toBe("keep")
})

it("discards remapped errors when new external validation arrives", () => {
  function Example({ errors }: { errors: Record<string, string> }) {
    return (
      <Form action="/x" errors={errors} focusOnError={false}>
        <RepeatingGroup name="rows" min={2}>
          <Text name="city" />
        </RepeatingGroup>
      </Form>
    )
  }
  const { rerender } = render(<Example errors={{ "rows.0.city": "Initial" }} />)
  click("Move item 1 down")
  expect(screen.getAllByRole("textbox")[1]).toHaveAttribute("aria-invalid", "true")
  rerender(<Example errors={{ "rows.0.city": "Updated" }} />)
  expect(screen.getAllByRole("textbox")[0]).toHaveAttribute("aria-invalid", "true")
  expect(screen.queryByText("Initial")).not.toBeInTheDocument()
})

it("scopes custom ids and linked fields to the row that owns them", () => {
  const { container } = render(
    <Form action="/x">
      <RepeatingGroup name="rows" min={2}>
        <Checkbox name="include" id="show-city" />
        <ConditionalWrapper enableElem="#show-city" enableCheckbox>
          <Text name="city" default="Malé" />
        </ConditionalWrapper>
      </RepeatingGroup>
    </Form>,
  )
  fireEvent.click(screen.getAllByRole("checkbox")[1]!)
  expect(fd(container).has("rows[0][city]")).toBe(false)
  expect(fd(container).get("rows[1][city]")).toBe("Malé")
  click("Move item 2 up")
  expect(fd(container).get("rows[0][city]")).toBe("Malé")
  expect(fd(container).has("rows[1][city]")).toBe(false)
})

it("uses the submitted record identity for model fallbacks after a validation redirect", () => {
  const { container } = render(
    <Form
      model={{
        members: [
          { id: 1, city: "Malé" },
          { id: 2, city: "Addu" },
        ],
      }}
      old={{
        members: [
          { id: "2", name: "އަލީ" },
          { id: "", name: "ހަސަން" },
        ],
      }}
    >
      <RepeatingGroup name="members">
        <Text name="city" />
      </RepeatingGroup>
    </Form>,
  )
  expect(fd(container).get("members[0][city]")).toBe("Addu")
  expect(fd(container).get("members[1][city]")).toBe("")
})

it("inherits dot naming through nested groups when requested", () => {
  const { container } = render(
    <Form
      model={{ houses: [{ members: [{ name: "އަލީ" }] }] }}
      errors={{ "houses.0.members.0.name": "Required" }}
      focusOnError={false}
    >
      <RepeatingGroup name="houses" nameFormat="dot">
        <RepeatingGroup name="members">
          <Text name="name" thaana />
        </RepeatingGroup>
      </RepeatingGroup>
    </Form>,
  )
  expect(fd(container).get("houses.0.members.0.name")).toBe("އަލީ")
  expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true")
})
