import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { FormsProvider } from "../../core/provider"
import { Form } from "../../components/form"
import { onu } from "."
import { AdditionalFilesUpload } from "./additional-files-upload"

it("submits attachment changes and restores the original files on form reset", async () => {
  const user = userEvent.setup()
  const { container } = render(
    <FormsProvider ui={onu}>
      <Form files model={{ docs: [{ id: 1, name: "lease.pdf" }] }}>
        <AdditionalFilesUpload name="docs" label="Documents" maxFiles={1} required thaana />
        <button type="reset">Reset</button>
      </Form>
    </FormsProvider>,
  )
  const form = container.querySelector("form")!
  const picker = container.querySelector<HTMLInputElement>("input[type=file]:not([hidden])")!
  expect(picker).toHaveAccessibleName("Documents")
  await user.click(screen.getByRole("button", { name: "Remove lease.pdf" }))
  expect(new FormData(form).get("docs[removed][]")).toBe("1")
  expect(picker).toBeRequired()
  await user.upload(picker, new File(["123"], "report.pdf", { type: "application/pdf" }))
  expect(picker).not.toBeRequired()
  expect(screen.getByRole("button", { name: "Restore lease.pdf" })).toBeDisabled()
  fireEvent.change(screen.getByLabelText("Display name"), { target: { value: "ރިޕޯޓް" } })
  expect(new FormData(form).get("docs[added][0][name]")).toBe("ރިޕޯޓް")
  expect(form.querySelector('input[name="docs[added][0][file]"]')).toBeInTheDocument()
  await user.click(screen.getByRole("button", { name: "Remove report.pdf" }))
  expect(new FormData(form).has("docs[added][0][name]")).toBe(false)
  await user.click(screen.getByRole("button", { name: "Reset" }))
  expect(new FormData(form).has("docs[removed][]")).toBe(false)
})
