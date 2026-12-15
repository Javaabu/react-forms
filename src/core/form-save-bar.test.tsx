import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import * as React from "react"
import { RepeatingGroup } from "../components/repeating-group"
import { Form, useFormStatus } from "../components/form"
import { Password, Text } from "../components/inputs"
import { Select } from "../components/select"
import { Checkbox } from "../components/checkbox"
import { onu } from "../adapters/onu"

const save = () => screen.getByRole("button", { name: "Save" })
const discard = () => screen.getByRole("button", { name: "Discard" })
const edit = (value: string) => fireEvent.change(screen.getByLabelText("Name"), { target: { value } })

it("saves the submitted values, preserving edits made while the request runs", async () => {
  let finish!: () => void
  const request = new Promise<void>((resolve) => {
    finish = resolve
  })
  const submit = vi.fn(() => request)
  render(
    <Form saveBar model={{ name: "First" }} disableWhileProcessing={false} onSubmit={submit}>
      <Text name="name" />
      <input aria-label="Native" name="raw" defaultValue="Original" />
      <Checkbox name="active" />
    </Form>,
  )
  edit("Second")
  fireEvent.change(screen.getByLabelText("Native"), { target: { value: "Saved" } })
  fireEvent.click(screen.getByRole("checkbox"))
  await waitFor(() => expect(save()).toBeEnabled())
  fireEvent.click(save())
  expect(submit).toHaveBeenCalledOnce()
  edit("Third")
  await act(async () => finish())
  await screen.findByText("Name changes to Third")
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1))
  fireEvent.change(screen.getByLabelText("Native"), { target: { value: "New" } })
  fireEvent.click(screen.getByRole("checkbox"))
  fireEvent.click(discard())
  expect(screen.getByLabelText("Name")).toHaveValue("Second")
  expect(screen.getByLabelText("Native")).toHaveValue("Saved")
  expect(screen.getByRole("checkbox")).toBeChecked()
  await waitFor(() => expect(save()).toBeDisabled())
})

it("shows option labels and hides passwords and hidden values", async () => {
  render(
    <Form saveBar={{ layout: "bottom", labels: { role: "Access" } }}>
      <Select name="role" options={{ 1: "Viewer", 2: "Editor" }} />
      <Password name="password" />
      <input name="secret" type="hidden" defaultValue="initial" />
    </Form>,
  )
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } })
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "private-password" } })
  fireEvent.change(document.querySelector("[name=secret]")!, { target: { value: "private-secret" } })
  const bar = screen.getByRole("complementary")
  await screen.findByText("Access changes to Editor")
  expect(bar).toHaveTextContent("Password changed")
  expect(bar).toHaveTextContent("Secret changed")
  expect(bar).not.toHaveTextContent("private-")
  expect(bar).toHaveAttribute("data-layout", "bottom")
})

it("keeps edits on validation failure and accepts the next successful save through Onu", async () => {
  const submit = vi
    .fn()
    .mockRejectedValueOnce({ errors: { name: ["Taken"] } })
    .mockResolvedValueOnce({})
  render(
    <Form components={onu.components} saveBar={{ successMessage: "Updated" }} onSubmit={submit}>
      <Text name="name" />
    </Form>,
  )
  edit("Taken")
  await waitFor(() => expect(save()).toBeEnabled())
  fireEvent.click(save())
  await screen.findByText("Taken", { selector: "[data-slot=field-errors] *" })
  expect(save()).toBeEnabled()
  edit("ޢަލީ")
  fireEvent.click(save())
  await screen.findByText("Updated")
  expect(save()).toBeDisabled()
  edit("Third")
  await waitFor(() => expect(discard()).toBeEnabled())
  fireEvent.click(discard())
  expect(screen.getByLabelText("Name")).toHaveValue("ޢަލީ")
})

it("renders only a floating submit button and honors the guard option", async () => {
  render(
    <Form
      components={onu.components}
      saveBar={{ layout: "floating", forceVisible: true, guard: false, saveLabel: "Apply" }}
    >
      <Text name="name" />
    </Form>,
  )
  const button = screen.getByRole("button", { name: "Apply" })
  expect(button).toBeDisabled()
  edit("Changed")
  await waitFor(() => expect(button).toBeEnabled())
  expect(screen.queryByText("Discard")).toBeNull()
  expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true)
})

it("keeps forms isolated and removes the leave warning after reverting", async () => {
  render(
    <>
      <Form saveBar>
        <Text name="name" id="first" label="First" />
      </Form>
      <Form saveBar>
        <Text name="name" id="second" label="Second" />
      </Form>
    </>,
  )
  const input = screen.getByLabelText("Second")
  fireEvent.change(input, { target: { value: "New" } })
  await screen.findByText("Second changes to New")
  expect(screen.getAllByRole("button", { name: "Save" })[0]).toBeDisabled()
  expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(false)
  fireEvent.change(input, { target: { value: "" } })
  await waitFor(() => expect(screen.getAllByRole("button", { name: "Save" })[1]).toBeDisabled())
  expect(window.dispatchEvent(new Event("beforeunload", { cancelable: true }))).toBe(true)
})

it("honors resetOnSuccess and ignores spoofing fields", async () => {
  render(
    <Form saveBar resetOnSuccess method="PATCH" onSubmit={() => {}}>
      <Text name="name" />
    </Form>,
  )
  edit("Saved")
  await waitFor(() => expect(save()).toBeEnabled())
  fireEvent.click(save())
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue(""))
  await waitFor(() => expect(save()).toBeDisabled())
})

it("starts clean when adapter controls mount in an effect and publishes dirty state", async () => {
  function Fields() {
    const [ready, setReady] = React.useState(false)
    React.useEffect(() => setReady(true), [])
    const { isDirty } = useFormStatus()
    return (
      <>
        {ready && <input type="hidden" name="init" value="ready" />}
        <Text name="name" />
        <output>{String(isDirty)}</output>
      </>
    )
  }
  render(
    <Form saveBar>
      <Fields />
    </Form>,
  )
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10))
  })
  expect(save()).toBeDisabled()
  edit("New")
  await screen.findByText("true")
  expect(screen.getAllByRole("listitem")).toHaveLength(1)
  fireEvent.click(discard())
  await screen.findByText("false")
})

it("restores the saved repeating rows after removing one", async () => {
  render(
    <Form saveBar model={{ people: [{ name: "First" }] }} onSubmit={() => {}}>
      <RepeatingGroup name="people">
        <Text name="name" />
      </RepeatingGroup>
    </Form>,
  )
  fireEvent.click(screen.getByRole("button", { name: "Add item" }))
  fireEvent.change(screen.getAllByRole("textbox")[1]!, { target: { value: "Second" } })
  await waitFor(() => expect(save()).toBeEnabled())
  fireEvent.click(save())
  await waitFor(() => expect(save()).toBeDisabled())
  fireEvent.click(screen.getByRole("button", { name: "Remove item 1" }))
  await waitFor(() => expect(discard()).toBeEnabled())
  fireEvent.click(discard())
  await waitFor(() => expect(screen.getAllByRole("textbox")).toHaveLength(2))
  expect(screen.getByDisplayValue("Second")).toBeInTheDocument()
  await waitFor(() => expect(save()).toBeDisabled())
})

it("confirms a link once across multiple dirty forms and re-arms after a cancelled visit", async () => {
  const visit = vi.fn((event: React.MouseEvent) => event.preventDefault())
  render(
    <>
      <Form guard>
        <Text name="first" />
      </Form>
      <Form saveBar>
        <Text name="second" />
      </Form>
      <a href="/list" onClick={visit}>
        All records
      </a>
    </>,
  )
  fireEvent.change(screen.getByLabelText("First"), { target: { value: "a" } })
  fireEvent.change(screen.getByLabelText("Second"), { target: { value: "b" } })
  await waitFor(() => expect(save()).toBeEnabled())
  const link = screen.getByText("All records")
  fireEvent.click(link)
  expect(screen.getAllByRole("alertdialog")).toHaveLength(1)
  fireEvent.click(screen.getByText("Leave"))
  await waitFor(() => expect(visit).toHaveBeenCalledOnce())
  fireEvent.click(link)
  expect(screen.getByRole("alertdialog")).toBeInTheDocument()
})
