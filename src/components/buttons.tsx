"use client"

import * as React from "react"

import type { ButtonColor, ButtonSlotProps, LinkButtonSlotProps } from "../core/adapter"
import { useFormState } from "../core/form-context"
import { useUi } from "../core/provider"
import { useFormsTranslation } from "../core/strings"
import { useSyncedState } from "../support/use-synced-state"

export type { ButtonColor }

export interface ButtonProps extends Omit<ButtonSlotProps, "color"> {
  /** Bootstrap colour (`primary`, `danger`, `outline-secondary`, …). Default `primary`. */
  color?: ButtonColor
  /**
   * Show a spinner once the form submits (js-utilities' `animate-submit`): on a
   * valid native submit, or while the surrounding `Form` processes.
   */
  animate?: boolean
}

/** `<x-forms::button>`. */
export function Button({ color = "primary", animate, type = "button", onClick, loading, ...props }: ButtonProps) {
  const ui = useUi()
  const form = useFormState()
  // A click starts the spinner; any change of the form's status (submitting, error, …) resets it.
  const [clicked, setClicked] = useSyncedState(false, form?.status)

  // A native submit that doesn't leave the page never changes the status. Coming back to the page
  // from the back-forward cache shows it again with the spinner on, so reset it then.
  React.useEffect(() => {
    if (!clicked) return
    const reset = () => setClicked(false)
    window.addEventListener("pageshow", reset)
    return () => window.removeEventListener("pageshow", reset)
  }, [clicked, setClicked])

  return (
    <ui.Button
      {...props}
      type={type}
      color={color}
      loading={loading ?? (animate ? clicked || !!form?.processing : undefined)}
      onClick={(event) => {
        onClick?.(event)
        if (!animate || event.defaultPrevented) return
        const owner = event.currentTarget.form
        if (!owner || !owner.checkValidity()) return
        setClicked(true)
        // A submit something else handled (`Form` with a router or `onSubmit`, or your own
        // handler) isn't a page load: the form's processing state drives the spinner from here.
        // React's handlers run after this listener, so look once the event is done.
        owner.addEventListener(
          "submit",
          (submit) =>
            setTimeout(() => {
              if (submit.defaultPrevented) setClicked(false)
            }),
          { once: true },
        )
      }}
    />
  )
}

/** `<x-forms::submit>`: a submit button that shows a spinner while the form submits. */
export function Submit({ animate = true, children, ...props }: Omit<ButtonProps, "type">) {
  const { t } = useFormsTranslation()
  const named = props["aria-label"] || props["aria-labelledby"]
  return (
    <Button {...props} type="submit" animate={animate}>
      {children ?? (named ? null : t("submit"))}
    </Button>
  )
}

export interface LinkButtonProps extends Omit<LinkButtonSlotProps, "href" | "color"> {
  url?: string
  color?: ButtonColor
}

/** `<x-forms::link-button>`: a link styled as a button. */
export function LinkButton({ url, color = "primary", ...props }: LinkButtonProps) {
  const ui = useUi()
  return <ui.LinkButton {...props} href={url ?? "#"} color={color} />
}

export interface ButtonGroupProps {
  /** `false` stacks the buttons vertically. Default `true`. */
  inline?: boolean
  className?: string
  children?: React.ReactNode
}

/** `<x-forms::button-group>`. */
export function ButtonGroup({ inline = true, ...props }: ButtonGroupProps) {
  const ui = useUi()
  return <ui.ButtonGroup {...props} orientation={inline ? "horizontal" : "vertical"} />
}
