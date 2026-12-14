"use client"

import * as React from "react"

import { errorsFor, selectErrorBag, type FormErrors } from "./errors"
import { useScopedFieldName } from "./field-scope"
import { useFormsConfig } from "./provider"

export type FormStatus = "idle" | "submitting" | "success" | "error"

export interface FormState {
  isDirty?: boolean
  wasSuccessful?: boolean
  recentlySuccessful?: boolean
  /** `true` while the form submits. */
  processing: boolean
  status: FormStatus
  /** Upload progress (0–100) of the current submit, or `null`. */
  progress: number | null
  /** Fields are disabled (the form's `disabled`, or while processing). */
  disabled: boolean
  /** Every error the form shows, in dot notation. */
  errors: FormErrors
  /** A general message (e.g. "The form could not be submitted."). */
  message: string | null
  /** Show errors, e.g. from your own request. Focuses the first invalid field. */
  setErrors: (errors: FormErrors | null, message?: string | null) => void
  /** Clears a field's errors; fields call it when edited. */
  clearErrors: (name: string) => void
  /** Update validation paths when rows move or are removed. */
  reindexErrors?: (name: string, positions: number[]) => void
  /** Goes up when the fields should return to their starting values (`reset`). */
  resetVersion: number
  /** Field names to reset, or `null` for all. */
  resetNames: string[] | null
  formRef: React.RefObject<HTMLFormElement | null>
}

const FormStateContext = React.createContext<FormState | null>(null)

/** Provides a form's state to the fields inside. `Form` renders it. */
export const FormStateProvider = FormStateContext.Provider

/** The surrounding `Form`'s state (processing, status, progress, errors), or `null` outside one. */
export function useFormState(): FormState | null {
  return React.useContext(FormStateContext)
}

const NO_ERRORS: string[] = []

/**
 * The errors of one field: from the surrounding `Form`, or, outside a form or
 * with a `bag`, from `FormsProvider errors` (the default bag, or the named one).
 */
export function useFieldErrors(name: string | undefined, bag?: string): string[] {
  const form = useFormState()
  const { errors: provided, router } = useFormsConfig()
  const page = router?.usePageErrors?.()
  // A named bag reads the page's errors (router or provider); otherwise the form's.
  const errors = form && !bag ? form.errors : selectErrorBag(page ?? provided, bag)
  const list = errorsFor(errors, useScopedFieldName(name ?? ""))
  return list.length ? list : NO_ERRORS
}

/**
 * The surrounding form's reset version as it applies to the field `name`: it follows
 * resets that include the field and stays put on those that don't.
 */
export function useResetVersion(name: string): number {
  const form = useFormState()
  const version = form?.resetVersion ?? 0
  const fullName = useScopedFieldName(name)
  const resets =
    !form ||
    !form.resetNames ||
    form.resetNames.some(
      (target) => target === fullName || fullName.startsWith(target + "[") || fullName.startsWith(target + "."),
    )
  const [applied, setApplied] = React.useState(version)
  if (resets && applied !== version) setApplied(version)
  return resets ? version : applied
}
