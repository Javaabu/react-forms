export interface UploadContext {
  /** Report progress from 0 to 100. */
  onProgress: (percent: number) => void
  /** Aborted when the user cancels or the component unmounts. */
  signal: AbortSignal
}

/** Uploads one file and resolves with the server's response. Reject to show an error. */
export type UploadFn<R = unknown> = (file: File, context: UploadContext) => Promise<R>

/** Error thrown by `xhrUpload` for non-2xx responses. */
export class UploadError extends Error {
  status: number
  response: unknown
  constructor(message: string, status: number, response?: unknown) {
    super(message)
    this.name = "UploadError"
    this.status = status
    this.response = response
  }
}

export interface XhrUploadOptions {
  /** Endpoint the file is posted to. */
  url: string
  /** HTTP method. Default `POST`. */
  method?: string
  /** Form field name for the file. Default `file`. */
  fieldName?: string
  /** Extra headers, e.g. `{ "X-CSRF-TOKEN": token }`. */
  headers?: Record<string, string>
  /** Extra form fields sent with the file. */
  data?: Record<string, string | Blob>
  /** Send cookies cross-origin. */
  withCredentials?: boolean
}

function parseBody(xhr: XMLHttpRequest): unknown {
  const text = xhr.responseText
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/**
 * Uploads a file with `XMLHttpRequest` (the only browser API that reports upload progress).
 * Sends `Accept: application/json` and `X-Requested-With: XMLHttpRequest` and resolves with the parsed body, and rejects with an `UploadError` on failure.
 */
export function xhrUpload(
  file: File,
  { onProgress, signal }: UploadContext,
  { url, method = "POST", fieldName = "file", headers, data, withCredentials }: XhrUploadOptions,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    xhr.withCredentials = !!withCredentials
    const allHeaders = { Accept: "application/json", "X-Requested-With": "XMLHttpRequest", ...headers }
    for (const [key, value] of Object.entries(allHeaders)) xhr.setRequestHeader(key, value)

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100)
        resolve(parseBody(xhr))
      } else {
        reject(new UploadError(xhr.statusText, xhr.status, xhr.responseText))
      }
    }
    xhr.onerror = () => reject(new UploadError("", 0))
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"))

    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"))
      return
    }
    signal.addEventListener("abort", () => xhr.abort(), { once: true })

    const form = new FormData()
    form.append(fieldName, file, file.name)
    for (const [key, value] of Object.entries(data ?? {})) form.append(key, value)
    xhr.send(form)
  })
}

/** Builds an `UploadFn` that posts to a URL with `xhrUpload`. */
export function createXhrUploader(options: XhrUploadOptions): UploadFn {
  return (file, context) => xhrUpload(file, context, options)
}
