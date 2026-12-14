"use client"

import { PasswordInput, TextInput } from "@javaabu/onu"

import type * as React from "react"

import { AuthField, AuthLink, AuthShell, CheckboxRow, str, type AuthFormProps } from "./_auth-shell"

import { useFormsTranslation } from "../../core/strings"

export interface RegisterValues {
  name: string
  email: string
  password: string
  password_confirmation: string
  terms: boolean
}

export interface RegisterFormProps extends AuthFormProps<RegisterValues> {
  /** Link for "Already have an account? Sign in". */
  signInHref?: string
  /** Link to the terms. When set, an "I agree to the terms" checkbox is required. */
  termsHref?: string
  /** Type the name in Thaana (R13.3). */
  nameThaana?: boolean
}

/** Registration form: name, email, password and confirmation, optional terms checkbox. */
export function RegisterForm({
  signInHref,
  termsHref,
  nameThaana,
  title,
  description,
  defaultValues,
  submitLabel,
  extraFields,
  ...props
}: RegisterFormProps) {
  const { t } = useFormsTranslation()
  return (
    <AuthShell<RegisterValues>
      title={title ?? t("auth_registerTitle")}
      description={description ?? t("auth_registerDescription")}
      toValues={(v) => ({
        name: str(v, "name"),
        email: str(v, "email"),
        password: str(v, "password"),
        password_confirmation: str(v, "password_confirmation"),
        terms: !!v.terms,
      })}
      submit={submitLabel ?? t("auth_register")}
      after={
        signInHref ? (
          <p className="text-sm text-center text-muted-foreground">
            {t("auth_haveAccount")} <AuthLink href={signInHref}>{t("auth_signIn")}</AuthLink>
          </p>
        ) : null
      }
      {...props}
    >
      <AuthField label={t("auth_name")} name="name" required>
        <TextInput
          autoComplete="name"
          thaana={nameThaana}
          thaanaToggle={nameThaana}
          defaultValue={defaultValues?.name}
        />
      </AuthField>
      <AuthField label={t("auth_email")} name="email" required>
        <TextInput type="email" autoComplete="email" inputMode="email" dir="ltr" defaultValue={defaultValues?.email} />
      </AuthField>
      <AuthField label={t("auth_password")} name="password" required>
        <PasswordInput autoComplete="new-password" />
      </AuthField>
      <AuthField label={t("auth_confirmPassword")} name="password_confirmation" required>
        <PasswordInput autoComplete="new-password" />
      </AuthField>
      {extraFields}
      {termsHref ? (
        <CheckboxRow
          name="terms"
          label={t("auth_acceptTerms")}
          required
          defaultChecked={defaultValues?.terms}
          aside={
            <AuthLink href={termsHref} className="text-sm">
              {t("auth_readTerms")}
            </AuthLink>
          }
        />
      ) : null}
    </AuthShell>
  )
}
