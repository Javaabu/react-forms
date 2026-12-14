"use client"

import { PasswordInput } from "@javaabu/onu"

import type * as React from "react"

import { AuthField, AuthLink, AuthShell, str, useAuthFields, type AuthFormProps } from "./_auth-shell"

export interface ResetPasswordValues {
  token: string
  email: string
  password: string
  password_confirmation: string
}

export interface ResetPasswordFormProps extends AuthFormProps<ResetPasswordValues> {
  /** The reset token from the emailed link; sent as a hidden `token` field. */
  token: string
  /** Lock the username field (it usually comes from the link). Default `false`. */
  emailReadOnly?: boolean
  signInHref?: string
}

/** Sets a new password from an emailed reset link. */
export function ResetPasswordForm({
  token,
  emailReadOnly = false,
  signInHref,
  title,
  description,
  username,
  labels,
  defaultValues,
  submitLabel,
  extraFields,
  ...props
}: ResetPasswordFormProps) {
  const { label, usernameField, usernameValue } = useAuthFields(labels, username, defaultValues?.email, {
    readOnly: emailReadOnly,
  })
  return (
    <AuthShell<ResetPasswordValues>
      title={title ?? label("auth_resetTitle")}
      description={description ?? label("auth_resetDescription")}
      toValues={(v) => ({
        token: str(v, "token"),
        email: usernameValue(v),
        password: str(v, "password"),
        password_confirmation: str(v, "password_confirmation"),
      })}
      submit={submitLabel ?? label("auth_resetPassword")}
      after={
        signInHref ? (
          <p className="text-sm text-center">
            <AuthLink href={signInHref}>{label("auth_backToSignIn")}</AuthLink>
          </p>
        ) : null
      }
      {...props}
    >
      <input type="hidden" name="token" value={token} />
      {usernameField}
      <AuthField label={label("auth_newPassword")} name="password" required>
        <PasswordInput autoComplete="new-password" />
      </AuthField>
      <AuthField label={label("auth_confirmPassword")} name="password_confirmation" required>
        <PasswordInput autoComplete="new-password" />
      </AuthField>
      {extraFields}
    </AuthShell>
  )
}
