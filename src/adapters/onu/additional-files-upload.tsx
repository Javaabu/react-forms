"use client"

import * as React from "react"
import {
  AdditionalFilesUpload as AttachmentPicker,
  syncInputFiles,
  type AdditionalFilesUploadProps as PickerProps,
} from "@javaabu/onu"
import { useAttachments, type AttachmentOptions } from "../../components/use-attachments"
import { useField, splitFieldProps, type FieldProps } from "../../components/field"
import { useFieldValue } from "../../core/binding"

export type AdditionalFilesUploadProps = FieldProps &
  Omit<AttachmentOptions, "existing"> &
  Pick<
    PickerProps,
    | "existing"
    | "withName"
    | "withDescription"
    | "thaana"
    | "accept"
    | "minSize"
    | "maxSize"
    | "onReject"
    | "className"
    | "classNames"
    | "aria-label"
  >

export function AdditionalFilesUpload(props: AdditionalFilesUploadProps) {
  const { field, rest } = splitFieldProps(props)
  const f = useField(field)
  const { existing: supplied, value, defaultValue, onValueChange, maxFiles, ...picker } = rest
  const bound = useFieldValue(field.name, field.model, field.default)
  const existing = supplied ?? (Array.isArray(bound) ? bound : [])
  const { total, ...actions } = useAttachments({
    name: field.name,
    existing,
    value,
    defaultValue,
    onValueChange,
    maxFiles,
    disabled: f.disabled,
  })
  const { name, disabled } = f.control
  return f.wrap(
    <>
      <AttachmentPicker
        {...picker}
        {...actions}
        existing={existing}
        id={f.id}
        disabled={disabled}
        required={field.required && total === 0}
      />
      {actions.value.removed.map((id) => (
        <input key={id} type="hidden" name={`${name}[removed][]`} disabled={disabled} value={id} />
      ))}
      {actions.value.added.map((item, index) => {
        const base = `${name}[added][${index}]`
        return (
          <React.Fragment key={item.key}>
            <input
              type="file"
              hidden
              tabIndex={-1}
              disabled={disabled}
              name={`${base}[file]`}
              ref={(el) => syncInputFiles(el, [item.file])}
            />
            {picker.withName !== false && (
              <input type="hidden" name={`${base}[name]`} disabled={disabled} value={item.name} />
            )}
            {picker.withDescription !== false && (
              <input type="hidden" name={`${base}[description]`} disabled={disabled} value={item.description} />
            )}
          </React.Fragment>
        )
      })}
    </>,
  )
}
