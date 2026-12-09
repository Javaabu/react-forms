"use client"

import { PasswordInput, TextInput, FormField } from "@javaabu/onu"

import type * as React from "react"

import { AuthLink, AuthShell, str, type AuthFormProps } from "./_auth-shell"

import { useFormsTranslation } from "../../core/strings"

export interface ResetPasswordValues {
  token: string
  email: string
  password: string
  password_confirmation: string
}

export interface ResetPasswordFormProps extends AuthFormProps<ResetPasswordValues> {
  /** The reset token from the emailed link; sent as a hidden `token` field. */
  token: string
  /** Lock the email field (it usually comes from the link). Default `false`. */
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
  defaultValues,
  submitLabel,
  extraFields,
  ...props
}: ResetPasswordFormProps) {
  const { t } = useFormsTranslation()
  return (
    <AuthShell<ResetPasswordValues>
      title={title ?? t("auth_resetTitle")}
      description={description ?? t("auth_resetDescription")}
      toValues={(v) => ({
        token: str(v, "token"),
        email: str(v, "email"),
        password: str(v, "password"),
        password_confirmation: str(v, "password_confirmation"),
      })}
      submit={submitLabel ?? t("auth_resetPassword")}
      after={
        signInHref ? (
          <p className="text-sm text-center">
            <AuthLink href={signInHref}>{t("auth_backToSignIn")}</AuthLink>
          </p>
        ) : null
      }
      {...props}
    >
      <input type="hidden" name="token" value={token} />
      <FormField label={t("auth_email")} name="email" required>
        <TextInput
          type="email"
          autoComplete="email"
          inputMode="email"
          dir="ltr"
          readOnly={emailReadOnly}
          defaultValue={defaultValues?.email}
        />
      </FormField>
      <FormField label={t("auth_newPassword")} name="password" required>
        <PasswordInput autoComplete="new-password" />
      </FormField>
      <FormField label={t("auth_confirmPassword")} name="password_confirmation" required>
        <PasswordInput autoComplete="new-password" />
      </FormField>
      {extraFields}
    </AuthShell>
  )
}
