"use client"

import * as React from "react"

import { FormSaveBar } from "../core/form-save-bar"
import type { FormSaveBarOptions, FormsComponents } from "../core/adapter"
import { Model, OldInput } from "../core/binding"
import {
  errorEntries,
  errorsFor,
  findField,
  focusField,
  focusFirstInvalid,
  readValidationErrors,
  selectErrorBag,
  withoutField,
  toDotNotation,
  type FormErrors,
  type ValidationPayload,
} from "../core/errors"
import { FormStateProvider, useFieldErrors, useFormState, type FormState, type FormStatus } from "../core/form-context"
import { FormsProvider, useCsrfToken, useFormsConfig, useUi } from "../core/provider"
import { registry } from "../core/registry"
import {
  formDataToObject,
  isSpoofed,
  resolveAction,
  saveDraft,
  type RouterFormState,
  type FormAction,
  type FormValues,
  type HttpMethod,
  type VisitOptions,
} from "../core/router"
import { useFormAutosave, type FormAutosaveOptions, type FormAutosaveWatchOptions } from "../core/use-form-autosave"
import { useFormsTranslation } from "../core/strings"
import { useField, type FieldProps } from "./field"

function FormAutosave(options: FormAutosaveWatchOptions) {
  const { AutosaveIndicator } = useUi()
  const draft = useFormAutosave(options)
  return <AutosaveIndicator {...draft} />
}

export type FormSubmitHandler<T> = (values: T, event: React.FormEvent<HTMLFormElement>) => unknown

/** The optional Inertia entry point supplies the installed peer's component options. */
export interface RouterFormOptions {
  headers?: Record<string, string>
  replace?: boolean
}
export interface FormProps<T = FormValues>
  extends
    RouterFormOptions,
    Omit<
      React.ComponentProps<"form">,
      keyof RouterFormOptions | "onSubmit" | "onError" | "onProgress" | "action" | "method"
    > {
  /**
   * Where the form submits: a URL, or a Laravel Wayfinder route (`store()`) or route
   * function (`update`, called with `model`). The route's method is used unless `method` is set.
   */
  action?: FormAction
  /** Show save and discard actions for edits, or a floating submit button. */
  saveBar?: boolean | FormSaveBarOptions["layout"] | FormSaveBarOptions
  /** Warn before leaving with unsaved edits. Defaults to the save bar's guard setting. */
  guard?: boolean
  /** Save selected draft fields independently of submission and display the adapter's indicator. */
  autosave?: boolean | FormAutosaveOptions
  /** HTTP method. `PUT`, `PATCH` and `DELETE` are sent as `POST` with a `_method` field. Default: the route's, else `POST`. */
  method?: string
  /** Model the fields inside are bound to. Also passed to an `action` route function. */
  model?: unknown
  /** Allow file uploads (`enctype="multipart/form-data"`). */
  files?: boolean
  /** Old input (flashed request data) for the fields inside. */
  old?: Record<string, unknown> | null
  /** Add the `_token` field to non-GET forms. Default `true`. */
  csrf?: boolean
  /**
   * Submit with your own code. Gets the values (from `FormData`).
   * Return a promise to show the processing state; throw a Laravel 422 body, an axios
   * error, a 422 `Response` or a `ValidationError` to show field errors.
   */
  onSubmit?: FormSubmitHandler<T>
  /** Errors to show, e.g. from your own request. Wins over page errors. */
  errors?: FormErrors | null
  /** The error bag to read (Laravel's `$errors->getBag()`, Inertia's `errorBag`). Also sent with Inertia visits. */
  errorBag?: string
  /** Mark the form as processing. */
  processing?: boolean
  /** Disable every field. */
  disabled?: boolean
  /** Disable fields while processing. Default `true`. */
  disableWhileProcessing?: boolean
  /**
   * Show the error summary at the top. Default `false`, as in Blade: errors show under their
   * fields. A general message (a failed submit) still shows at the top.
   */
  summary?: boolean
  summaryTitle?: React.ReactNode
  /** Focus the first invalid field when errors arrive. Default `true`. */
  focusOnError?: boolean
  /** Options for router visits: `preserveScroll`, `preserveState`, `only`, `headers`, … */
  visitOptions?: VisitOptions
  preserveScroll?: VisitOptions["preserveScroll"]
  preserveState?: VisitOptions["preserveState"]
  /** Reset the fields after a successful submit: `true`, or the names to reset. */
  resetOnSuccess?: boolean | string[]
  /** Upload progress, 0–100. */
  onProgress?: (percentage: number) => void
  onSuccess?: (result: unknown) => void
  onError?: (error: unknown, payload: ValidationPayload | null) => void
  /** Replace adapter components for this form: `{ Select: MySelect }`. */
  components?: Partial<FormsComponents>
}

const SAFE_METHODS = ["get", "head", "options"]

/**
 * `<x-forms::form>`: a `<form>` with Laravel's method spoofing and CSRF token,
 * `files`, model binding and old input. It shows validation errors under their
 * fields and in a summary, and submits natively, through `onSubmit`, or through the configured router.
 */
export function Form<T = FormValues>(props: FormProps<T>) {
  const [transportSaves, setTransportSaves] = React.useState(0)
  const [transportReset, setTransportReset] = React.useState({ version: 0, names: null as string[] | null })
  const Owner = useFormsConfig().router?.Form
  if (!Owner) return <FormBody {...props} />
  const {
    action,
    model,
    method,
    visitOptions,
    preserveScroll,
    preserveState,
    only,
    replace,
    headers,
    errorBag,
    transform,
    onSuccess,
    onProgress,
    onError,
    resetOnSuccess,
    disableWhileProcessing,
    autosave: _autosave,
    saveBar: _saveBar,
    guard: _guard,
    old: _old,
    csrf: _csrf,
    processing: _processing,
    errors: _errors,
    disabled: _disabled,
    components: _components,
    summary: _summary,
    summaryTitle: _title,
    focusOnError: _focus,
    files,
    ref: _ref,
    onSubmit: _submit,
    ...rest
  } = props
  const { headers: visitHeaders, transform: visitTransform, ...options } = visitOptions ?? {}
  const route = resolveAction(action, model)
  const verb = method?.toLowerCase() ?? route.method ?? "post"
  return (
    <Owner
      {...rest}
      encType={files ? "multipart/form-data" : rest.encType}
      onReset={(event: React.FormEvent<HTMLFormElement>) => {
        rest.onReset?.(event)
        if (!event.defaultPrevented) setTransportReset((current) => ({ version: current.version + 1, names: null }))
      }}
      action={route.url}
      method={isSpoofed(verb as HttpMethod) ? "post" : verb}
      options={{
        ...options,
        preserveScroll: preserveScroll ?? visitOptions?.preserveScroll,
        preserveState: preserveState ?? visitOptions?.preserveState ?? "errors",
        only: only ?? visitOptions?.only,
        replace: replace ?? visitOptions?.replace,
      }}
      headers={headers ?? visitHeaders}
      errorBag={errorBag}
      transform={transform ?? visitTransform}
      onSuccess={async (page: unknown) => {
        const result = await onSuccess?.(page)
        if (props.saveBar || props.guard) setTransportSaves((n) => n + 1)
        if (resetOnSuccess)
          setTransportReset((current) => ({
            version: current.version + 1,
            names: Array.isArray(resetOnSuccess) ? resetOnSuccess : null,
          }))
        return result
      }}
      onError={(errors: FormErrors) => onError?.(errors, { errors })}
      onProgress={(event: { percentage?: number } | null) =>
        event?.percentage !== undefined && onProgress?.(event.percentage)
      }
      resetOnSuccess={resetOnSuccess}
      disableWhileProcessing={disableWhileProcessing ?? true}
    >
      {(slot: RouterFormState) => (
        <FormBody
          {...props}
          action={route.url}
          method={verb}
          transport={slot}
          transportSaves={transportSaves}
          transportReset={transportReset}
        />
      )}
    </Owner>
  )
}

function FormBody<T>(
  props: FormProps<T> & {
    transport?: RouterFormState
    transportSaves?: number
    transportReset?: { version: number; names: string[] | null }
  },
) {
  const {
    autosave,
    saveBar,
    guard,
    transportSaves,
    headers,
    transport: slot,
    transportReset,
    action,
    method: methodProp,
    model,
    files,
    old,
    csrf = true,
    onSubmit,
    errors: errorsProp,
    errorBag,
    processing: processingProp,
    disabled,
    disableWhileProcessing = true,
    summary = false,
    summaryTitle,
    focusOnError = true,
    visitOptions,
    preserveScroll,
    preserveState,
    resetOnSuccess,
    onProgress,
    onSuccess,
    onError,
    components,
    children,
    encType,
    onChange,
    ref,
    ...formProps
  } = props

  const ui = useUi()
  const config = useFormsConfig()
  const { t } = useFormsTranslation()
  const token = useCsrfToken()
  const router = config.router

  const resolved = resolveAction(action, model)
  const method = ((methodProp?.toLowerCase() as HttpMethod | undefined) ?? resolved.method ?? "post") as HttpMethod
  const spoof = isSpoofed(method)
  const htmlMethod = method === "get" ? "GET" : "POST"

  // Page-level errors and old input, from the router (Inertia page props) or the provider.
  const pageErrors = router?.usePageErrors?.()
  const routerOld = router?.useOldInput?.()

  const formRef = React.useRef<HTMLFormElement>(null)
  const busy = React.useRef(false)
  const pendingFocus = React.useRef(false)
  const [saves, setSaves] = React.useState(0)
  const [submitting, setSubmitting] = React.useState(false)
  const [status, setStatus] = React.useState<FormStatus>("idle")
  const [progress, setProgress] = React.useState<number | null>(null)
  const [serverErrors, setServerErrors] = React.useState<FormErrors | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const [reset, setReset] = React.useState<{ version: number; names: string[] | null }>({ version: 0, names: null })

  // External errors (page, provider, props, Inertia slot). Editing a field hides its error until new errors arrive.
  const external: FormErrors = {
    ...selectErrorBag(pageErrors ?? config.errors, errorBag),
    ...errorsProp,
  }
  const externalKey = JSON.stringify([external, (transportReset ?? reset).version])
  const [edited, setEdited] = React.useState<{ key: string; names: string[]; moved?: FormErrors }>({
    key: externalKey,
    names: [],
  })
  const editedNames = edited.key === externalKey ? edited.names : []
  let visible = external
  for (const name of editedNames) visible = withoutField(visible, name)
  const merged = {
    ...visible,
    ...(edited.key === externalKey ? edited.moved : undefined),
    ...slot?.errors,
    ...serverErrors,
  }
  const mergedKey = JSON.stringify(merged)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `mergedKey` stands for the contents of `merged`.
  const errors = React.useMemo<FormErrors>(() => merged, [mergedKey])

  // New external errors (e.g. after an Inertia visit) move focus too. Declared before the focus effect below.
  const hasExternal = errorEntries(merged).length > 0
  React.useEffect(() => {
    if (hasExternal) pendingFocus.current = true
  }, [mergedKey, hasExternal])

  const processing = !!processingProp || submitting || !!slot?.processing
  // A disabled control can lose focus during a submit. Never interrupt a user who moved on.
  const lastFocused = React.useRef<HTMLElement | null>(null)
  const fieldsDisabled = disableWhileProcessing && processing
  const wasDisabled = React.useRef(fieldsDisabled)
  React.useEffect(() => {
    const ended = wasDisabled.current && !fieldsDisabled
    wasDisabled.current = fieldsDisabled
    const target = lastFocused.current
    if (ended && target && formRef.current?.contains(target) && document.activeElement === document.body) {
      target.focus({ preventScroll: true })
    }
  }, [fieldsDisabled])
  const shownProgress = slot?.progress?.percentage ?? progress

  const setErrors = React.useCallback((next: FormErrors | null, nextMessage?: string | null) => {
    const entries = errorEntries(next)
    setServerErrors(entries.length ? Object.fromEntries(entries) : null)
    setMessage(nextMessage ?? null)
    if (entries.length || nextMessage) {
      pendingFocus.current = true
      setStatus("error")
    }
  }, [])

  const formErrors = slot?.errors
  const formClearErrors = slot?.clearErrors
  const clearErrors = React.useCallback(
    (name: string) => {
      setServerErrors((current) => {
        if (!current) return current
        const next = withoutField(current, name)
        return next === current ? current : Object.keys(next).length ? next : null
      })
      setEdited((current) => {
        const names = current.key === externalKey ? current.names : []
        const moved = current.key === externalKey && current.moved ? withoutField(current.moved, name) : undefined
        if (names.includes(name) && current.moved === moved) return current
        return { key: externalKey, names: names.includes(name) ? names : [...names, name], moved }
      })
      if (formClearErrors && errorsFor(formErrors as FormErrors | undefined, name).length) {
        const remaining = withoutField(formErrors ?? {}, name)
        formClearErrors(...Object.keys(formErrors ?? {}).filter((key) => !(key in remaining)))
      }
    },
    [externalKey, formErrors, formClearErrors, setEdited],
  )

  // Rows keep their errors when they move. Laravel indexes by the submitted position.
  function reindexErrors(name: string, positions: number[]) {
    const base = toDotNotation(name)
    const removed: string[] = []
    const moved: FormErrors = {}
    const movedServer: FormErrors = {}
    for (const [key, messages] of Object.entries(errors)) {
      const path = toDotNotation(key)
      if (path === base) {
        removed.push(key)
        continue
      }
      if (!path.startsWith(base + ".")) continue
      const [index, ...rest] = path.slice(base.length + 1).split(".")
      if (!index || !/^\d+$/.test(index)) continue
      const position = positions[Number(index)]
      if (position === Number(index)) continue
      removed.push(key)
      if (position !== undefined && position >= 0) {
        const destination = serverErrors?.[key] !== undefined ? movedServer : moved
        destination[[base, position, ...rest].join(".")] = messages
      }
    }
    if (!removed.length) return
    setEdited((current) => {
      const previous = current.key === externalKey ? current : undefined
      const next = { ...previous?.moved }
      for (const key of removed) delete next[key]
      return {
        key: externalKey,
        names: [...new Set([...(previous?.names ?? []), ...removed])],
        moved: { ...next, ...moved },
      }
    })
    const transportKeys = removed.filter((key) => formErrors?.[key] !== undefined)
    if (transportKeys.length) formClearErrors?.(...transportKeys)
    setServerErrors((current) => {
      const next = { ...current }
      for (const key of removed) delete next[key]
      Object.assign(next, movedServer)
      return Object.keys(next).length ? next : null
    })
  }

  React.useEffect(() => {
    if (!pendingFocus.current || processing) return
    pendingFocus.current = false
    if (!focusOnError) return
    if (!focusFirstInvalid(formRef.current, errors)) {
      formRef.current?.querySelector<HTMLElement>("[data-forms-summary]")?.focus()
    }
  })

  const finishWithSuccess = (result: unknown) => {
    setStatus("success")
    if (saveBar || guard) setSaves((n) => n + 1)
    if (resetOnSuccess) {
      setReset((r) => ({ version: r.version + 1, names: Array.isArray(resetOnSuccess) ? resetOnSuccess : null }))
    }
    onSuccess?.(result)
  }

  const fail = async (error: unknown) => {
    const payload = await readValidationErrors(error)
    if (payload) setErrors(payload.errors, errorEntries(payload.errors).length ? null : payload.message)
    else {
      setMessage(t("submit_failed"))
      pendingFocus.current = true
    }
    setStatus("error")
    onError?.(error, payload)
  }

  const options: VisitOptions = {
    ...visitOptions,
    ...(preserveScroll !== undefined ? { preserveScroll } : null),
    ...(preserveState !== undefined ? { preserveState } : null),
  }

  async function runHandler(values: T, event: React.FormEvent<HTMLFormElement>) {
    busy.current = true
    setSubmitting(true)
    setStatus("submitting")
    setServerErrors(null)
    setMessage(null)
    try {
      finishWithSuccess(await onSubmit!(values, event))
    } catch (error) {
      await fail(error)
    } finally {
      busy.current = false
      setSubmitting(false)
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (busy.current || processing) {
      event.preventDefault() // no double submits
      return
    }
    const element = event.currentTarget

    const submitter = (event.nativeEvent as SubmitEvent).submitter ?? undefined
    if (onSubmit) {
      event.preventDefault()
      const values = formDataToObject(new FormData(element, submitter)) as T
      void runHandler(values, event)
      return
    }
    if (router?.submit) {
      event.preventDefault()
      const data = new FormData(element, submitter)
      busy.current = true
      setServerErrors(null)
      setMessage(null)
      router.submit(
        {
          url: resolved.url ?? window.location.href,
          method,
          data,
          form: element,
          errorBag,
          options,
        },
        {
          onStart: () => {
            setSubmitting(true)
            setStatus("submitting")
            setProgress(null)
          },
          onProgress: (percentage) => {
            setProgress(percentage)
            onProgress?.(percentage)
          },
          onSuccess: (result) => finishWithSuccess(result),
          onError: (errs, msg) => {
            setErrors(errs, msg ?? null)
            onError?.(errs, { errors: errs, message: msg ?? undefined })
          },
          onFailure: (error) => void fail(error),
          onFinish: () => {
            busy.current = false
            setSubmitting(false)
            setProgress(null)
          },
        },
      )
    }
    // Otherwise the browser submits the form.
  }

  function handleChange(event: React.ChangeEvent<HTMLFormElement>) {
    onChange?.(event)
    const name = (event.target as unknown as HTMLInputElement).name
    if (name) clearErrors(name)
  }

  // Fields re-render with the form anyway (they are its children), so this isn't memoized.
  const state: FormState = {
    processing,
    status: slot
      ? processing
        ? "submitting"
        : Object.keys(errors).length
          ? "error"
          : slot.wasSuccessful
            ? "success"
            : "idle"
      : status,
    isDirty: slot?.isDirty,
    wasSuccessful: slot?.wasSuccessful,
    recentlySuccessful: slot?.recentlySuccessful,
    progress: shownProgress ?? null,
    disabled: !!disabled || (disableWhileProcessing && processing),
    errors,
    message,
    setErrors,
    clearErrors,
    reindexErrors,
    resetVersion: (transportReset ?? reset).version,
    resetNames: (transportReset ?? reset).names,
    formRef,
  }

  const attach = React.useCallback(
    (node: HTMLElement | null) => {
      const element = node?.closest("form") ?? null
      formRef.current = element
      if (typeof ref === "function") return ref(element)
      if (ref) ref.current = element
    },
    [ref],
  )
  const transportOwned = !!slot
  const ariaBusy = formProps["aria-busy"]
  React.useLayoutEffect(() => {
    if (!transportOwned || !formRef.current) return
    if (processing) formRef.current.setAttribute("aria-busy", "true")
    else if (ariaBusy !== undefined) formRef.current.setAttribute("aria-busy", String(ariaBusy))
    else formRef.current.removeAttribute("aria-busy")
  }, [transportOwned, processing, ariaBusy])

  const draft = autosave === true ? {} : autosave && autosave.enabled !== false ? autosave : undefined
  const target =
    draft?.action === undefined || draft.onSave ? { url: resolved.url, method } : resolveAction(draft.action, model)
  const draftMethod = (draft?.method?.toLowerCase() ?? target.method ?? "post") as HttpMethod
  const Scope = components?.Form ?? ui.Form
  let content: React.ReactNode = (
    <Scope
      onFocusCapture={(event) => {
        lastFocused.current = event.target
      }}
      aria-busy={processing || undefined}
      onChange={
        slot
          ? (event) => {
              const name = (event.target as HTMLInputElement).name
              if (name) clearErrors(name)
            }
          : undefined
      }
      ref={slot ? attach : undefined}
      processing={processing}
      disabled={!!disabled || (disableWhileProcessing && processing)}
      errors={errors}
    >
      {csrf && !SAFE_METHODS.includes(method) && token ? <input type="hidden" name="_token" value={token} /> : null}
      {spoof ? <input type="hidden" name="_method" value={method.toUpperCase()} /> : null}
      {summary ? <ErrorSummary title={summaryTitle} /> : <ErrorSummary errors={null} title={summaryTitle} />}
      {saveBar || guard ? (
        <FormSaveBar
          showBar={!!saveBar}
          guard={guard}
          options={typeof saveBar === "string" ? { layout: saveBar } : typeof saveBar === "object" ? saveBar : {}}
          saves={transportSaves ?? saves}
          resetOnSuccess={resetOnSuccess}
          native={!slot && !router?.submit && !onSubmit}
        >
          {children}
        </FormSaveBar>
      ) : (
        children
      )}
      {draft && (
        <FormAutosave
          key={JSON.stringify([target.url, draftMethod])}
          fields={draft.fields}
          delay={draft.delay}
          onSave={
            draft.onSave ??
            ((data, signal) =>
              saveDraft(
                target.url ?? window.location.href,
                draftMethod,
                data,
                signal,
                csrf ? token : null,
                headers ?? visitOptions?.headers,
              ))
          }
        />
      )}
    </Scope>
  )
  if (!slot)
    content = (
      <form
        {...formProps}
        ref={attach}
        action={resolved.url}
        method={htmlMethod}
        encType={files ? "multipart/form-data" : encType}
        data-status={status}
        aria-busy={processing || undefined}
        onSubmit={handleSubmit}
        onChange={handleChange}
        onReset={(event) => {
          formProps.onReset?.(event)
          if (!event.defaultPrevented) setReset((current) => ({ version: current.version + 1, names: null }))
        }}
      >
        {content}
      </form>
    )
  content = <FormStateProvider value={state}>{content}</FormStateProvider>
  const oldInput = old !== undefined ? old : routerOld
  if (oldInput !== undefined) content = <OldInput old={oldInput}>{content}</OldInput>
  if (model !== undefined && model !== null) content = <Model model={model}>{content}</Model>
  if (components) content = <FormsProvider components={components}>{content}</FormsProvider>
  return content
}

export interface ErrorSummaryProps {
  /** Errors to list. Default: the surrounding form's. */
  errors?: FormErrors | null
  /** List this error bag of `FormsProvider errors` (Blade's `bag`). */
  bag?: string
  /** A general message. Default: the form's. */
  message?: React.ReactNode
  /** Heading. Default: "Please correct the errors below." */
  title?: React.ReactNode
  /** Field labels by name: `{ email: "Email" }`. Default: the labels of the fields on the page. */
  labels?: Record<string, React.ReactNode>
  className?: string
}

/**
 * A summary of every error at the top of a form. Each entry links to its field
 * and focuses it. `Form summary` renders one at the top; or render it yourself
 * to place it elsewhere.
 */
export function ErrorSummary({
  errors: errorsProp,
  bag,
  message: messageProp,
  title,
  labels,
  className,
}: ErrorSummaryProps) {
  const ui = useUi()
  const form = useFormState()
  const config = useFormsConfig()
  const page = config.router?.usePageErrors?.()
  const { t } = useFormsTranslation()
  const errors =
    errorsProp !== undefined ? errorsProp : bag || !form ? selectErrorBag(page ?? config.errors, bag) : form.errors
  const message = messageProp !== undefined ? messageProp : form?.message
  const entries = errorEntries(errors)
  if (!entries.length && !message) return null

  const items = entries.map(([name, messages]) => ({
    name,
    label: labels?.[name] ?? registry.labelOf(name),
    messages,
  }))

  return (
    <div data-forms-summary tabIndex={-1} className="outline-none">
      <ui.ErrorSummary
        title={title ?? (entries.length ? t("error_summary_title") : message)}
        description={entries.length ? message : undefined}
        items={items}
        onSelect={(name) => {
          const root = form?.formRef.current ?? document
          const field = findField(root, name)
          return field ? (focusField(field), true) : false
        }}
        className={className}
      />
    </div>
  )
}

export interface FormGroupProps extends Omit<FieldProps, "model" | "default" | "name"> {
  /** Field name: generates the label and looks up errors. */
  name?: string
  /** Render the label as an empty label (keeps the column in inline layouts). */
  blankLabel?: boolean
  /** `false` renders the children without the group. Default `true`. */
  wrap?: boolean
  children: React.ReactNode
}

/** `<x-forms::form-group>`: label, help and errors around any control. */
export function FormGroup({ name = "", label, blankLabel, wrap = true, children, ...props }: FormGroupProps) {
  const field = useField({ ...props, name, label })
  if (!wrap) return <>{children}</>
  const shown = blankLabel ? undefined : name || label ? field.markedLabel : undefined
  return field.wrap(children, { label: shown })
}

export interface LabelProps extends Omit<React.ComponentProps<"label">, "children"> {
  /** Label text. The children (Blade's slot) win over it. */
  label?: React.ReactNode
  required?: boolean
  children?: React.ReactNode
}

/** `<x-forms::label>`: a label with the required marker. Renders nothing without content. */
export function Label({ label, required, children, ...props }: LabelProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  if (!children && !label) return null
  const marker = !children && required ? t("required_text") : ""
  return (
    <ui.Label {...props} required={!!marker}>
      {children ?? label}
      {marker ? <ui.RequiredMarker symbol={marker} /> : null}
    </ui.Label>
  )
}

/** `<x-forms::label-required>`: the required marker. `text` defaults to the translated `*`. */
export function LabelRequired({ text, className }: { text?: string; className?: string }) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const symbol = text ?? t("required_text")
  return symbol ? <ui.RequiredMarker symbol={symbol} className={className} /> : null
}

/** `<x-forms::input-help>`: help text under a control. */
export function InputHelp(props: { id?: string; className?: string; children?: React.ReactNode }) {
  const ui = useUi()
  return <ui.HelpText {...props} />
}

export interface ErrorsProps {
  /** Field name (bracket or dot notation). */
  name: string
  /** Read this error bag of `FormsProvider errors` instead of the form's errors. */
  bag?: string
  /** Show only the first message, like Blade's `@error`. Default `true`. */
  firstOnly?: boolean
  id?: string
  className?: string
}

/** `<x-forms::errors>`: the validation errors of one field, from the surrounding `Form`. */
export function Errors({ name, bag, firstOnly = true, ...props }: ErrorsProps) {
  const ui = useUi()
  const errors = useFieldErrors(name, bag)
  if (!errors.length) return null
  return <ui.FieldErrors {...props} errors={firstOnly ? errors.slice(0, 1) : errors} />
}

/** The surrounding form's status, for custom submit buttons and progress bars. */
export function useFormStatus() {
  const form = useFormState()
  return {
    processing: form?.processing ?? false,
    status: form?.status ?? "idle",
    progress: form?.progress ?? null,
    isDirty: form?.isDirty ?? false,
    wasSuccessful: form?.wasSuccessful ?? form?.status === "success",
    recentlySuccessful: form?.recentlySuccessful ?? false,
    errors: form?.errors ?? {},
  }
}
