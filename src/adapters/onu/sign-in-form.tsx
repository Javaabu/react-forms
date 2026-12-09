"use client"

import { cn, PasswordInput, TextInput, Divider, FormField } from "@javaabu/onu"

import * as React from "react"

import { AuthLink, AuthShell, CheckboxRow, str, type AuthFormProps } from "./_auth-shell"

import { useFormsTranslation } from "../../core/strings"

export interface SignInValues {
  email: string
  password: string
  remember: boolean
}

export interface SignInFormProps extends AuthFormProps<SignInValues> {
  /** Link for "Forgot password?". Hidden when omitted. */
  forgotPasswordHref?: string
  /** Link for "Create an account". Hidden when omitted. */
  registerHref?: string
  /** Show "Remember me". Default `true`. */
  showRemember?: boolean
  /** A single sign-on button (or several), shown under an "or" divider. */
  sso?: React.ReactNode
}

/** Email + password sign-in form with remember me, forgot-password link and an optional single sign-on slot. */
export function SignInForm({
  forgotPasswordHref,
  registerHref,
  showRemember = true,
  sso,
  title,
  description,
  defaultValues,
  submitLabel,
  extraFields,
  classNames,
  ...props
}: SignInFormProps) {
  const { t } = useFormsTranslation()
  return (
    <AuthShell<SignInValues>
      title={title ?? t("auth_signInTitle")}
      description={description ?? t("auth_signInDescription")}
      toValues={(v) => ({ email: str(v, "email"), password: str(v, "password"), remember: !!v.remember })}
      submit={submitLabel ?? t("auth_signIn")}
      after={
        <>
          {sso ? (
            <>
              {/* Lines either side of the label, no background, so it suits any card surface. */}
              <Divider label={t("auth_or")} className="text-sm" />
              <div data-slot="auth-sso" className={cn("grid", classNames?.sso)}>
                {sso}
              </div>
            </>
          ) : null}
          {registerHref ? (
            <p className="text-sm text-center text-muted-foreground">
              {t("auth_noAccount")} <AuthLink href={registerHref}>{t("auth_createAccount")}</AuthLink>
            </p>
          ) : null}
        </>
      }
      classNames={classNames}
      {...props}
    >
      <FormField label={t("auth_email")} name="email" required>
        <TextInput
          type="email"
          autoComplete="username"
          inputMode="email"
          dir="ltr"
          defaultValue={defaultValues?.email}
        />
      </FormField>
      <FormField
        label={t("auth_password")}
        name="password"
        required
        labelAside={
          forgotPasswordHref ? <AuthLink href={forgotPasswordHref}>{t("auth_forgotPassword")}</AuthLink> : null
        }
      >
        <PasswordInput autoComplete="current-password" defaultValue={defaultValues?.password} />
      </FormField>
      {showRemember ? (
        <CheckboxRow name="remember" label={t("auth_remember")} defaultChecked={defaultValues?.remember} />
      ) : null}
      {extraFields}
    </AuthShell>
  )
}
