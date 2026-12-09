import { fetchApiOptions, parseApiItem, valueUrlFor } from "./api-options"

it("requests a Laravel resource page and maps nested fields", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(
      Response.json({ data: [{ id: 1, names: { dv: "މާލެ" } }], meta: { current_page: 2, last_page: 3 } }),
    )
  vi.stubGlobal("fetch", fetch)
  try {
    const signal = new AbortController().signal
    const page = await fetchApiOptions(
      { url: "/api/islands", labelKey: "names.dv", params: { atoll: "K" }, perPage: 10 },
      "ma",
      2,
      signal,
    )
    expect(fetch).toHaveBeenCalledWith(
      "/api/islands?atoll=K&search=ma&page=2&per_page=10",
      expect.objectContaining({ signal }),
    )
    expect(page).toMatchObject({ options: [{ value: "1", label: "މާލެ" }], hasMore: true })
    expect(valueUrlFor("/api/islands/{value}", "a/b")).toBe("/api/islands/a%2Fb")
    expect(parseApiItem({ data: { id: 1, name: "މާލެ" } })).toMatchObject({ value: "1", label: "މާލެ" })
  } finally {
    vi.unstubAllGlobals()
  }
})
