import * as React from "react"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"

import { router, useFormContext } from "@inertiajs/react"
import { Form, useFormStatus } from "../components/form"
import { Text } from "../components/inputs"
import { mergeAdapters } from "../core/adapter"
import { FormsProvider } from "../core/provider"
import { onu } from "../adapters/onu"
import { html } from "../adapters/html"
import { LinkButton } from "../components/buttons"
import { Table, TableHeading } from "../components/listing"
import { inertia, inertiaLinks } from "."

const page = {
  url: "/",
  props: { errors: {} as Record<string, unknown>, old: undefined as Record<string, unknown> | undefined },
}
vi.mock("@inertiajs/react", async (original) => ({
  ...(await original<typeof import("@inertiajs/react")>()),
  usePage: () => page,
  Link: ({ href, children, ...props }: { href: string; children?: React.ReactNode }) => (
    <a href={href} data-inertia-link="" {...props}>
      {children}
    </a>
  ),
}))

beforeEach(() => {
  page.props = { errors: {}, old: undefined }
  page.url = "/"
})

function withInertia(ui: React.ReactElement) {
  return render(<FormsProvider router={inertia}>{ui}</FormsProvider>)
}

describe("the Inertia router", () => {
  it("submits the save bar through Inertia and discards to the latest success", async () => {
    const visit = vi.spyOn(router, "visit").mockImplementation(() => {})
    try {
      const { container } = withInertia(
        <Form action="/users/3" saveBar model={{ name: "Ali" }} components={onu.components}>
          <Text name="name" />
        </Form>,
      )
      expect(container.querySelector("form")).not.toHaveAttribute("savebar")
      const input = screen.getByRole("textbox")
      const save = screen.getByRole("button", { name: "Save" })
      fireEvent.input(input, { target: { value: "ޢަލީ" } })
      await waitFor(() => expect(save).toBeEnabled())
      fireEvent.click(save)
      expect(visit).toHaveBeenCalledWith("/users/3", expect.objectContaining({ data: { name: "ޢަލީ" } }))
      await act(async () => {
        await visit.mock.calls[0]![1]!.onSuccess?.(page as never)
      })
      await waitFor(() => expect(save).toBeDisabled())
      fireEvent.input(input, { target: { value: "Another" } })
      await waitFor(() => expect(save).toBeEnabled())
      fireEvent.click(screen.getByRole("button", { name: "Discard" }))
      expect(input).toHaveValue("ޢަލީ")
      await waitFor(() => expect(save).toBeDisabled())
    } finally {
      visit.mockRestore()
    }
  })

  it("saves drafts through the Form prop without visiting the Inertia action", async () => {
    const visit = vi.spyOn(router, "visit").mockImplementation(() => {})
    const onSave = vi.fn()
    try {
      const { container } = withInertia(
        <Form
          action={{ url: "/articles/1", method: "patch" }}
          components={onu.components}
          autosave={{ fields: ["title"], delay: 0, onSave }}
        >
          <Text name="title" />
        </Form>,
      )
      expect(container.querySelector("form")).not.toHaveAttribute("autosave")
      fireEvent.input(screen.getByRole("textbox"), { target: { value: "ސުރުޚީ" } })
      await screen.findByText("Saved just now")
      expect([...onSave.mock.calls[0]![0]]).toEqual([["title", "ސުރުޚީ"]])
      expect(visit).not.toHaveBeenCalled()
    } finally {
      visit.mockRestore()
    }
  })

  it("renders one Inertia form, binds the model and publishes slot state", async () => {
    function Status() {
      const context = useFormContext()
      return (
        <output>{JSON.stringify({ ...useFormStatus(), hasValidator: typeof context?.validate === "function" })}</output>
      )
    }
    const visit = vi.spyOn(router, "visit").mockImplementation(() => {})
    try {
      const { container } = withInertia(
        <Form
          components={onu.components}
          action={{ url: "/users/3", method: "patch" }}
          model={{ name: "Ali" }}
          resetOnSuccess
          preserveScroll
          errorBag="edit"
          headers={{ "X-Test": "1" }}
          only={["users"]}
          transform={(data) => ({ ...data, transformed: true })}
        >
          <Text name="name" />
          <Status />
          <button type="submit">Save</button>
        </Form>,
      )
      const forms = container.querySelectorAll("form")
      expect(forms).toHaveLength(1)
      expect(new FormData(forms[0]).get("name")).toBe("Ali")
      fireEvent.input(screen.getByRole("textbox"), { target: { value: "ޢަލީ" } })
      await waitFor(() =>
        expect(JSON.parse(screen.getByRole("status").textContent!)).toMatchObject({
          isDirty: true,
          hasValidator: true,
        }),
      )
      fireEvent.click(screen.getByText("Save"))
      expect(visit).toHaveBeenCalledWith(
        "/users/3",
        expect.objectContaining({
          method: "post",
          errorBag: "edit",
          only: ["users"],
          preserveScroll: true,
          headers: { "X-Test": "1" },
          data: { name: "ޢަލީ", _method: "PATCH", transformed: true },
        }),
      )
      const callbacks = visit.mock.calls[0]![1]!
      act(() => {
        callbacks.onStart?.({} as never)
        callbacks.onProgress?.({ percentage: 40 } as never)
      })
      expect(forms[0]).toHaveAttribute("aria-busy", "true")
      expect(screen.getByRole("textbox")).toBeDisabled()
      expect(JSON.parse(screen.getByRole("status").textContent!)).toMatchObject({ progress: 40, processing: true })
      act(() => {
        callbacks.onError?.({ name: "ނަން ލިޔުއްވާ." })
        callbacks.onFinish?.({} as never)
      })
      expect(forms[0]).not.toHaveAttribute("aria-busy")
      expect(screen.getByRole("textbox")).toHaveFocus()
      expect(screen.getByText("ނަން ލިޔުއްވާ.")).toBeInTheDocument()
      await act(async () => {
        await callbacks.onSuccess?.(page as never)
      })
      expect(screen.getByRole("textbox")).toHaveValue("Ali")
      expect(JSON.parse(screen.getByRole("status").textContent!)).toMatchObject({
        wasSuccessful: true,
        recentlySuccessful: true,
      })
    } finally {
      visit.mockRestore()
    }
  })

  it("reads errors (with bags) and old input from the page props", () => {
    page.props = {
      errors: { title: "Required.", createUser: { name: "ނަން ލިޔުއްވާ." } },
      old: { title: "Old title" },
    }
    withInertia(
      <>
        <Form summary={false}>
          <Text name="title" />
        </Form>
        <Form errorBag="createUser" summary={false}>
          <Text name="name" />
        </Form>
      </>,
    )
    expect(screen.getByText("Required.")).toBeInTheDocument()
    expect(screen.getByText("ނަން ލިޔުއްވާ.")).toBeInTheDocument()
    expect(screen.getByLabelText("Title")).toHaveValue("Old title")
  })
})

describe("the page URL", () => {
  it("comes from usePage().url, so listings render the same on the server", () => {
    page.url = "/users?orderby=name&order=DESC"
    withInertia(
      <Table model="users" headers={<TableHeading label="ނަން" sortable="name" />}>
        {null}
      </Table>,
    )
    expect(document.querySelector("[data-sort-field=name]")).toHaveAttribute("aria-sort", "descending")
  })
})

describe("inertiaLinks", () => {
  it("renders Inertia's Link for app URLs and plain anchors for others", () => {
    render(
      <FormsProvider ui={mergeAdapters(html, inertiaLinks)}>
        <LinkButton url="/users/create">Create</LinkButton>
        <LinkButton url="https://javaabu.com">External</LinkButton>
      </FormsProvider>,
    )
    expect(screen.getByText("Create").closest("a")).toHaveAttribute("data-inertia-link")
    expect(screen.getByText("External").closest("a")).not.toHaveAttribute("data-inertia-link")
  })
})
