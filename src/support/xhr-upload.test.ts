import { createXhrUploader, UploadError, xhrUpload } from "./xhr-upload"
const file = (name: string) => new File(["data"], name)
class FakeXhr {
  static last: FakeXhr
  method = ""
  url = ""
  headers: Record<string, string> = {}
  withCredentials = false
  status = 0
  statusText = ""
  responseText = ""
  body: FormData | null = null
  upload: { onprogress: ((e: { lengthComputable: boolean; loaded: number; total: number }) => void) | null } = {
    onprogress: null,
  }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  onabort: (() => void) | null = null
  aborted = false
  constructor() {
    FakeXhr.last = this
  }
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  setRequestHeader(key: string, value: string) {
    this.headers[key] = value
  }
  send(body: FormData) {
    this.body = body
  }
  abort() {
    this.aborted = true
    this.onabort?.()
  }
  respond(status: number, body: string, statusText = "") {
    this.status = status
    this.responseText = body
    this.statusText = statusText
    this.onload?.()
  }
}

describe("xhrUpload", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("posts the file with JSON headers, reports progress and resolves with the body", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    const onProgress = vi.fn()
    const upload = createXhrUploader({
      url: "/uploads",
      fieldName: "attachment",
      headers: { "X-CSRF-TOKEN": "abc" },
      data: { collection: "documents" },
      withCredentials: true,
    })
    const promise = upload(file("a.pdf"), { onProgress, signal: new AbortController().signal })
    const xhr = FakeXhr.last
    expect(xhr.method).toBe("POST")
    expect(xhr.url).toBe("/uploads")
    expect(xhr.withCredentials).toBe(true)
    expect(xhr.headers).toMatchObject({
      Accept: "application/json",
      "X-Requested-With": "XMLHttpRequest",
      "X-CSRF-TOKEN": "abc",
    })
    expect(xhr.body?.get("attachment")).toBeInstanceOf(File)
    expect(xhr.body?.get("collection")).toBe("documents")
    xhr.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 })
    xhr.upload.onprogress?.({ lengthComputable: false, loaded: 0, total: 0 })
    expect(onProgress).toHaveBeenCalledWith(50)
    xhr.respond(201, JSON.stringify({ id: 7 }))
    await expect(promise).resolves.toEqual({ id: 7 })
    expect(onProgress).toHaveBeenLastCalledWith(100)
  })

  it("resolves with text or null bodies", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    const signal = new AbortController().signal
    const a = xhrUpload(file("a"), { onProgress: vi.fn(), signal }, { url: "/u" })
    FakeXhr.last.respond(200, "ok")
    await expect(a).resolves.toBe("ok")
    const b = xhrUpload(file("a"), { onProgress: vi.fn(), signal }, { url: "/u" })
    FakeXhr.last.respond(204, "")
    await expect(b).resolves.toBeNull()
  })

  it("rejects with the status text and raw response", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    const promise = xhrUpload(file("a"), { onProgress: vi.fn(), signal: new AbortController().signal }, { url: "/u" })
    FakeXhr.last.respond(422, "file rejected", "Invalid file")
    const error = await promise.catch((e: unknown) => e)
    expect(error).toBeInstanceOf(UploadError)
    expect((error as UploadError).message).toBe("Invalid file")
    expect((error as UploadError).status).toBe(422)
    expect((error as UploadError).response).toBe("file rejected")
  })

  it("falls back to the status text, and handles network errors", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    const signal = new AbortController().signal
    const a = xhrUpload(file("a"), { onProgress: vi.fn(), signal }, { url: "/u" })
    FakeXhr.last.respond(500, "", "Server Error")
    await expect(a).rejects.toMatchObject({ message: "Server Error", status: 500, response: "" })
    const b = xhrUpload(file("a"), { onProgress: vi.fn(), signal }, { url: "/u" })
    FakeXhr.last.onerror?.()
    await expect(b).rejects.toMatchObject({ status: 0 })
  })

  it("aborts with the signal", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeXhr)
    const controller = new AbortController()
    const promise = xhrUpload(file("a"), { onProgress: vi.fn(), signal: controller.signal }, { url: "/u" })
    controller.abort()
    expect(FakeXhr.last.aborted).toBe(true)
    await expect(promise).rejects.toMatchObject({ name: "AbortError" })

    const already = new AbortController()
    already.abort()
    await expect(
      xhrUpload(file("a"), { onProgress: vi.fn(), signal: already.signal }, { url: "/u" }),
    ).rejects.toMatchObject({ name: "AbortError" })
  })
})
