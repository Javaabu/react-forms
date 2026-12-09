import { fireEvent, render, waitFor } from "@testing-library/react"
import { SignInForm, RegisterForm, ForgotPasswordForm, ResetPasswordForm } from "../../onu"

describe("Fortify forms", () => {
  it.each([
    [<SignInForm />, ["email", "password", "remember"]],
    [<RegisterForm />, ["email", "name", "password", "password_confirmation"]],
    [<ForgotPasswordForm />, ["email"]],
    [<ResetPasswordForm token="secret" />, ["email", "password", "password_confirmation", "token"]],
  ] as const)("renders Laravel field names", (element, names) => {
    const { container } = render(element)
    for (const name of names) expect(container.querySelector(`[name="${name}"]`)).toBeTruthy()
  })
  it("shows Laravel 422 errors for a submitted field", async () => {
    const submit = vi.fn(async () => Response.json({ errors: { email: ["އީމެއިލް"] } }, { status: 422 }))
    const { container } = render(<ForgotPasswordForm onSubmit={submit} defaultValues={{ email: "user@example.mv" }} />)
    fireEvent.submit(container.querySelector("form")!)
    await waitFor(() => expect(container.querySelector("[name=email]")).toHaveAttribute("aria-invalid", "true"))
    expect(container).toHaveTextContent("އީމެއިލް")
    expect(submit).toHaveBeenCalledWith({ email: "user@example.mv" })
  })
})
