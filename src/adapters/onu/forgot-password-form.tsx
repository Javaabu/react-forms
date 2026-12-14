"use client"

import type * as React from "react"

import { AuthLink, AuthShell, useAuthFields, type AuthFormProps } from "./_auth-shell"

export interface ForgotPasswordValues {
  email: string
}

export interface ForgotPasswordFormProps extends AuthFormProps<ForgotPasswordValues> {
  /** Link back to sign in. */
  signInHref?: string
}

/** Requests a password reset link. Pass `status` once the link is sent. */
export function ForgotPasswordForm({
  signInHref,
  title,
  description,
  username,
  labels,
  defaultValues,
  submitLabel,
  extraFields,
  ...props
}: ForgotPasswordFormProps) {
  const { label, usernameField, usernameValue } = useAuthFields(labels, username, defaultValues?.email)
  return (
    <AuthShell<ForgotPasswordValues>
      title={title ?? label("auth_forgotTitle")}
      description={description ?? label("auth_forgotDescription")}
      toValues={(v) => ({ email: usernameValue(v) })}
      submit={submitLabel ?? label("auth_sendResetLink")}
      after={
        signInHref ? (
          <p className="text-sm text-center">
            <AuthLink href={signInHref}>{label("auth_backToSignIn")}</AuthLink>
          </p>
        ) : null
      }
      {...props}
    >
      {usernameField}
      {extraFields}
    </AuthShell>
  )
}
