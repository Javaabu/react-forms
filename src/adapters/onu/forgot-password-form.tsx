"use client"

import { TextInput, FormField } from "@javaabu/onu"

import type * as React from "react"

import { AuthLink, AuthShell, str, type AuthFormProps } from "./_auth-shell"

import { useFormsTranslation } from "../../core/strings"

export interface ForgotPasswordValues {
  email: string
}

export interface ForgotPasswordFormProps extends AuthFormProps<ForgotPasswordValues> {
  /** Link back to sign in. */
  signInHref?: string
}

/** Asks for an email to send a password reset link to. Pass `status` once the link is sent. */
export function ForgotPasswordForm({
  signInHref,
  title,
  description,
  defaultValues,
  submitLabel,
  extraFields,
  ...props
}: ForgotPasswordFormProps) {
  const { t } = useFormsTranslation()
  return (
    <AuthShell<ForgotPasswordValues>
      title={title ?? t("auth_forgotTitle")}
      description={description ?? t("auth_forgotDescription")}
      toValues={(v) => ({ email: str(v, "email") })}
      submit={submitLabel ?? t("auth_sendResetLink")}
      after={
        signInHref ? (
          <p className="text-sm text-center">
            <AuthLink href={signInHref}>{t("auth_backToSignIn")}</AuthLink>
          </p>
        ) : null
      }
      {...props}
    >
      <FormField label={t("auth_email")} name="email" required>
        <TextInput type="email" autoComplete="email" inputMode="email" dir="ltr" defaultValue={defaultValues?.email} />
      </FormField>
      {extraFields}
    </AuthShell>
  )
}
