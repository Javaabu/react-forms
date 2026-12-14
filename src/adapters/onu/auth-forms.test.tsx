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
    const email = container.querySelector("[name=email]")
    expect(email).toHaveAttribute("type", "email")
    expect(email).toHaveAttribute("inputmode", "email")
    expect(email).toHaveAttribute("dir", "ltr")
    expect(email).toHaveAttribute("autocomplete", element.type === SignInForm ? "username" : "email")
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

  it("uses the phone field for native submission and errors and retains the typed email value", async () => {
    const submit = vi.fn()
    const { container, getByLabelText } = render(
      <SignInForm
        username={{ name: "phone", type: "tel", label: "Phone" }}
        labels={{ auth_email: "Identifier" }}
        errors={{ phone: ["ފޯނު ނަންބަރު ނުބައި"] }}
        defaultValues={{ email: "7771234" }}
        onSubmit={submit}
      />,
    )
    const phone = getByLabelText(/Phone/)
    expect(phone).toHaveAttribute("type", "tel")
    expect(phone).not.toHaveAttribute("inputmode", "email")
    expect(phone).toHaveAttribute("aria-invalid", "true")
    expect(phone).toHaveValue("7771234")
    fireEvent.change(phone, { target: { value: "7775678" } })
    const form = container.querySelector("form")!
    const data = new FormData(form)
    expect(data.get("phone")).toBe("7775678")
    expect(data.has("email")).toBe(false)
    fireEvent.submit(form)
    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith(expect.objectContaining({ phone: "7775678", email: "7775678" })),
    )
  })

  it.each([
    [<SignInForm sso="SSO" labels={{ auth_or: <em>ނުވަތަ</em> }} />, "ނުވަތަ"],
    [<RegisterForm termsHref="/terms" labels={{ auth_acceptTerms: "Agree to terms" }} />, "Agree to terms"],
    [<ForgotPasswordForm signInHref="/login" labels={{ auth_backToSignIn: "Go back" }} />, "Go back"],
    [<ResetPasswordForm token="secret" labels={{ auth_resetPassword: "Save password" }} />, "Save password"],
  ] as const)("overrides auth text with %s", (element, text) => {
    expect(render(element).container).toHaveTextContent(text)
  })

  it("prefers explicit copy and respects the reset field settings", () => {
    const { container, getByLabelText } = render(
      <ResetPasswordForm
        token="secret"
        emailReadOnly
        title="Choose"
        description="Instructions"
        submitLabel="Save"
        labels={{
          auth_email: "Civil ID",
          auth_resetTitle: "Unused",
          auth_resetDescription: "Unused",
          auth_resetPassword: "Unused",
        }}
        username={{ name: "civil_id", type: "text", autoComplete: "off", inputMode: "numeric", dir: "auto" }}
      />,
    )
    const input = getByLabelText(/Civil ID/)
    expect(input).toHaveAttribute("name", "civil_id")
    expect(input).toHaveAttribute("readonly")
    expect(input).toHaveAttribute("autocomplete", "off")
    expect(input).toHaveAttribute("inputmode", "numeric")
    expect(input).toHaveAttribute("dir", "auto")
    expect(container).not.toHaveTextContent("Unused")
    for (const text of ["Choose", "Instructions", "Save"]) expect(container).toHaveTextContent(text)
  })
})
