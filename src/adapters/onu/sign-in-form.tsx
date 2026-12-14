"use client"

import { cn, PasswordInput, Divider } from "@javaabu/onu"

import * as React from "react"

import { AuthField, AuthLink, AuthShell, CheckboxRow, str, useAuthFields, type AuthFormProps } from "./_auth-shell"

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

/** Username and password sign-in form with remember me, forgot-password link and an optional single sign-on slot. */
export function SignInForm({
  forgotPasswordHref,
  registerHref,
  showRemember = true,
  sso,
  title,
  description,
  username,
  labels,
  defaultValues,
  submitLabel,
  extraFields,
  classNames,
  ...props
}: SignInFormProps) {
  const { label, usernameField, usernameValue } = useAuthFields(labels, username, defaultValues?.email, {
    autoComplete: "username",
  })
  return (
    <AuthShell<SignInValues>
      title={title ?? label("auth_signInTitle")}
      description={description ?? label("auth_signInDescription")}
      toValues={(v) => ({ email: usernameValue(v), password: str(v, "password"), remember: !!v.remember })}
      submit={submitLabel ?? label("auth_signIn")}
      after={
        <>
          {sso ? (
            <>
              {/* Lines either side of the label, no background, so it suits any card surface. */}
              <Divider label={label("auth_or")} className="text-sm" />
              <div data-slot="auth-sso" className={cn("grid", classNames?.sso)}>
                {sso}
              </div>
            </>
          ) : null}
          {registerHref ? (
            <p className="text-sm text-center text-muted-foreground">
              {label("auth_noAccount")} <AuthLink href={registerHref}>{label("auth_createAccount")}</AuthLink>
            </p>
          ) : null}
        </>
      }
      classNames={classNames}
      {...props}
    >
      {usernameField}
      <AuthField
        label={label("auth_password")}
        name="password"
        required
        labelAside={
          forgotPasswordHref ? <AuthLink href={forgotPasswordHref}>{label("auth_forgotPassword")}</AuthLink> : null
        }
      >
        <PasswordInput autoComplete="current-password" defaultValue={defaultValues?.password} />
      </AuthField>
      {showRemember ? (
        <CheckboxRow name="remember" label={label("auth_remember")} defaultChecked={defaultValues?.remember} />
      ) : null}
      {extraFields}
    </AuthShell>
  )
}
