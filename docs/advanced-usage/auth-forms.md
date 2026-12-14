---
title: Laravel auth forms
sidebar_position: 22
---

Import `SignInForm`, `RegisterForm`, `ForgotPasswordForm` and `ResetPasswordForm` from `@javaabu/forms/onu`. Each renders Onu controls and uses the surrounding FormsProvider router and accepts react-forms props through `formProps`. Named inputs in `extraFields` are included in the submission.

| Form | Built-in values |
| --- | --- |
| `SignInForm` | `email`, `password`, `remember` |
| `RegisterForm` | `name`, `email`, `password`, `password_confirmation`, `terms` |
| `ForgotPasswordForm` | `email` |
| `ResetPasswordForm` | `email`, `password`, `password_confirmation`, and the required `token` prop submitted as a hidden field |

For asynchronous submissions, the forms adapter reads [Laravel validation errors](../basic-usage/errors.md) and passes the field messages to Onu for display. With the Inertia router, the form reads its errors and processing state from Inertia. Without a router, it submits natively or calls the supplied asynchronous `onSubmit(values)`. Use `status` for a message such as a password reset link confirmation.

```tsx
import { SignInForm } from "@javaabu/forms/onu"

<SignInForm formProps={{ action: "/login", method: "post" }} />
```

## Custom usernames and wording

All four forms accept `username?: AuthUsernameField` and `labels?: Partial<Record<AuthLabelKey, ReactNode>>`. Import both types from `@javaabu/forms/onu`.

```tsx
<SignInForm
  username={{ name: "phone", type: "tel", label: "Phone", inputMode: "tel" }}
  defaultValues={{ email: "7771234" }}
  labels={{
    auth_signInDescription: "Enter your phone number and password.",
    auth_signIn: "Log in",
    auth_forgotPassword: "Need help?",
  }}
  forgotPasswordHref="/forgot-password"
  formProps={{ action: "/login", method: "post" }}
/>
```

The browser submits `phone` and Laravel errors belong under `phone`. The typed values in the table above stay stable. Use `defaultValues.email` to prefill the username. A custom `onSubmit` receives both the named field (`values.phone`) and its typed alias (`values.email`). If you forward that object to Laravel yourself, omit the alias when the endpoint only expects `phone`. On reset forms, `emailReadOnly` locks the configured username.

Every `AuthUsernameField` property is optional.

| Property | Default and options |
| --- | --- |
| `name` | `email`. Use the field name your server validates. |
| `type` | `email`, with `text` and `tel` also supported |
| `label` | The `auth_email` message or its override |
| `autoComplete` | `username` for sign-in, `email` elsewhere |
| `inputMode` | `email` for email inputs, otherwise unset |
| `dir` | `ltr`, with `rtl` and `auto` also supported |

`AuthLabelKey` includes every `auth_*` message key. Supply text or React elements for individual messages, including links, terms and the SSO divider. Missing or null entries use the current translation. Explicit `title`, `description`, `submitLabel` and `username.label` take priority. Changing the input type leaves the wording unchanged, so override descriptions that mention email when needed.
