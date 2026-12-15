import { fireEvent, render, screen, within } from "@testing-library/react"

import { FormsProvider } from "../core/provider"
import { Form } from "./form"
import {
  BulkActions,
  Filter,
  FilterSubmit,
  NoItems,
  Pagination,
  paginatorProps,
  PerPage,
  SearchForm,
  Table,
  TableCell,
  TableEmptyRow,
  TableHeading,
  TableRow,
  useTableSelection,
} from "./listing"

const users = [
  {
    id: 1,
    name: "ޢާއިޝަތު",
    active: true,
    role: { value: "admin", label: "Admin", color: "success" },
    tags: ["a", "b"],
  },
  { id: 2, name: "އިބްރާހީމް", active: false, role: null, tags: [] },
]

function values(form: HTMLFormElement) {
  return new FormData(form)
}

describe("Table", () => {
  it("selects rows, selects all, and formats cells", () => {
    const { container } = render(
      <Form>
        <Table model="users" headers={<TableHeading label="Name" />} striped>
          {users.map((user) => (
            <TableRow key={user.id} model={user}>
              <TableCell name="name" />
              <TableCell name="active" />
              <TableCell name="role" />
              <TableCell name="tags" />
            </TableRow>
          ))}
        </Table>
      </Form>,
    )
    const form = container.querySelector("form")!
    expect(screen.getByText("ޢާއިޝަތު")).toBeInTheDocument()
    expect(screen.getByText("Yes")).toBeInTheDocument()
    expect(screen.getByText("Admin")).toHaveAttribute("data-tone", "success")
    expect(screen.getByText("a, b")).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText("Select 1"))
    expect(values(form).getAll("users[]")).toEqual(["1"])
    const all = screen.getByLabelText("Select All") as HTMLInputElement
    expect(all.indeterminate).toBe(true)
    fireEvent.click(all)
    expect(values(form).getAll("users[]")).toEqual(["1", "2"])
    fireEvent.click(all)
    expect(values(form).getAll("users[]")).toEqual([])
  })

  it("wraps the table in a bulk actions form", () => {
    const { container } = render(
      <Table
        model="users"
        bulkForm={<BulkActions actions={{ delete: "Delete" }} />}
        bulkFormAction="/users/bulk"
        noCheckbox
      >
        <TableRow model={users[0]}>
          <TableCell name="name" />
        </TableRow>
        <TableEmptyRow columns={3}>Nothing</TableEmptyRow>
      </Table>,
    )
    const form = container.querySelector("form")!
    expect(form).toHaveAttribute("action", "/users/bulk")
    expect(within(form).getByRole("option", { name: "Delete" })).toBeInTheDocument()
    expect(values(form).get("redirect")).toBe(window.location.href)
    expect(screen.getByText("Nothing")).toHaveAttribute("colspan", "3")
    expect(container.querySelector('input[name="users[]"]')).toBeNull()
  })

  it("shares the selection with content inside the table", () => {
    function SelectionBar() {
      const selection = useTableSelection()
      if (!selection) return <span>No table</span>
      return (
        <>
          <span>
            {selection.selected.size} / {selection.rows.size} {selection.model}
          </span>
          <button type="button" onClick={() => selection.setSelected(selection.rows)}>
            ހުރިހާ
          </button>
          <button type="button" onClick={() => selection.setSelected([])}>
            ސާފު
          </button>
        </>
      )
    }
    const { container } = render(
      <>
        <SelectionBar />
        <Table model="users" bulkForm={<SelectionBar />}>
          {users.map((user) => (
            <TableRow key={user.id} model={user}>
              <TableCell name="name" />
            </TableRow>
          ))}
          <TableRow model={{ id: 3, name: "ޙަސަން" }} disableCheckbox>
            <TableCell name="name" />
          </TableRow>
        </Table>
      </>,
    )
    const form = container.querySelector("form")!
    expect(screen.getByText("No table")).toBeInTheDocument()
    expect(screen.getByText("0 / 2 users")).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText("Select 2"))
    expect(screen.getByText("1 / 2 users")).toBeInTheDocument()
    fireEvent.click(screen.getByText("ހުރިހާ"))
    expect(screen.getByText("2 / 2 users")).toBeInTheDocument()
    expect(values(form).getAll("users[]")).toEqual(["1", "2"])
    fireEvent.click(screen.getByText("ސާފު"))
    expect(values(form).getAll("users[]")).toEqual([])
    expect(screen.getByLabelText("Select All")).not.toBeChecked()
  })

  it("sorts by submitting the filter form", () => {
    const submit = vi.fn((event: Event) => event.preventDefault())
    render(
      <>
        <Form id="filter" method="GET" action="/users">
          <Filter>
            <span />
          </Filter>
        </Form>
        <Table model="users" headers={<TableHeading label="Name" sortable="name" />} />
      </>,
    )
    const form = document.getElementById("filter") as HTMLFormElement
    form.addEventListener("submit", submit)
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name" }))
    expect(submit).toHaveBeenCalled()
    expect(values(form).get("orderby")).toBe("name")
    expect(values(form).get("order")).toBe("ASC")
    expect(document.querySelector("[data-sort-field=name]")).toHaveAttribute("aria-sort", "none")
  })
})

describe("Table selection", () => {
  it("drops the ids of rows that leave the table", () => {
    let seen: ReadonlySet<string> | undefined
    function Count() {
      seen = useTableSelection()?.selected
      return null
    }
    const page = (ids: number[]) => (
      <Table model="users" bulkForm={<Count />}>
        {ids.map((id) => (
          <TableRow key={id} model={{ id, name: "ޢަލީ" }}>
            <TableCell name="name" />
          </TableRow>
        ))}
      </Table>
    )
    const { container, rerender } = render(page([1, 2]))
    fireEvent.click(container.querySelector('tbody input[type="checkbox"]')!)
    expect([...seen!]).toEqual(["1"])
    rerender(page([3, 4]))
    expect(seen!.size).toBe(0)
  })
})

describe("filters", () => {
  it("renders the filter, export and clear buttons", () => {
    render(
      <Form>
        <FilterSubmit cancelUrl="/users" export={{ xlsx: "Excel", csv: "CSV" }} />
        <PerPage amounts={[10, 25]} perPage={50} />
      </Form>,
    )
    expect(screen.getByRole("button", { name: "Filter" })).toHaveAttribute("type", "submit")
    expect(screen.getByRole("button", { name: "Export" })).toHaveAttribute("value", "xlsx")
    expect(screen.getByText("Clear").closest("a")).toHaveAttribute("href", "/users")
    expect(screen.getByRole("menuitem", { name: "CSV" })).toBeInTheDocument()
    // The current page size is kept even when it isn't one of the amounts.
    expect(screen.getByRole("option", { name: "50" })).toBeInTheDocument()
    expect(screen.getByLabelText("Per page")).toHaveValue("50")
  })

  it("submits the format of a list of exports", () => {
    render(
      <Form>
        <FilterSubmit cancelUrl="/users" export={["csv", "xlsx"]} />
      </Form>,
    )
    expect(screen.getByRole("button", { name: "Export" })).toHaveAttribute("value", "csv")
    expect(screen.getByRole("menuitem", { name: "xlsx" })).toBeInTheDocument()
  })

  it("renders a single export button and a search form", () => {
    render(
      <>
        <Form>
          <FilterSubmit cancelUrl="/users" export />
        </Form>
        <SearchForm action="/users" />
      </>,
    )
    expect(screen.getByRole("button", { name: "Export" })).toHaveAttribute("value", "1")
    const search = screen.getByPlaceholderText("Search...")
    expect(search).toHaveAttribute("name", "search")
    expect(search.closest("form")).toHaveAttribute("method", "GET")
  })
})

describe("NoItems", () => {
  it("shows the create button when allowed", () => {
    render(
      <FormsProvider authorize={(ability) => ability === "create"}>
        <NoItems model="App\\Models\\User" modelType="users" createAction="/users/create" icon="fa-solid fa-users" />
      </FormsProvider>,
    )
    expect(screen.getByText("Let's create some new users.")).toBeInTheDocument()
    expect(screen.getByText("Create New").closest("a")).toHaveAttribute("href", "/users/create")
  })

  it("hides it without permission", () => {
    render(<NoItems model="App\\Models\\User" title="ހުސް" message="އެއްވެސް އެއްޗެއް ނެތް" />)
    expect(screen.getByText("ހުސް")).toBeInTheDocument()
    expect(screen.queryByText("Create New")).not.toBeInTheDocument()
  })
})

describe("Pagination", () => {
  it("links to pages of a resource collection, keeping the query", () => {
    const { container } = render(<Pagination paginator={{ meta: { current_page: 3, last_page: 9, per_page: 10 } }} />)
    expect(container.querySelector('a[href="?page=4"]')).toBeInTheDocument()
    expect(screen.getByText("…", { exact: false })).toBeInTheDocument()
    expect(screen.getByLabelText("Page 3")).toHaveAttribute("aria-current", "page")
  })

  it("calls onPageChange with buttons", () => {
    const onPageChange = vi.fn()
    render(<Pagination paginator={{ current_page: 1, last_page: 2, per_page: 10 }} onPageChange={onPageChange} />)
    fireEvent.click(screen.getByLabelText("Next"))
    expect(onPageChange).toHaveBeenCalledWith(2)
  })

  it("shows previous / next for cursor paginators", () => {
    render(<Pagination paginator={{ next_cursor: "abc", next_page_url: "/users?cursor=abc", prev_page_url: null }} />)
    expect(screen.getByText("Next").closest("a")).toHaveAttribute("href", "/users?cursor=abc")
    expect(screen.getByText("Previous").closest("a")).toHaveAttribute("aria-disabled", "true")
  })

  it("renders nothing for one page", () => {
    const { container } = render(<Pagination paginator={{ current_page: 1, last_page: 1, per_page: 10 }} />)
    expect(container).toBeEmptyDOMElement()
  })
})

it("uses the server’s next link even when the resource path differs", () => {
  const props = paginatorProps({
    meta: { current_page: 2, per_page: "10", path: "/users?active=1" },
    links: { next: "/users?page=3" },
  })
  expect(props).toMatchObject({ page: 2, perPage: 10, hasNextPage: true })
  expect(props.getPageHref?.(3)).toBe("/users?page=3")
})

it("falls back to the paginator path when the server provides no links", () => {
  const props = paginatorProps({ current_page: 2, path: "/users?active=1#results" })
  expect(props.getPageHref?.(3)).toBe("/users?active=1&page=3#results")
})

it("keeps the server's query and page parameter even for pages omitted from the links", () => {
  const url = (n: number) => `/users?active=1&users_page=${n}#results`
  const paginator = {
    current_page: 2,
    per_page: 15,
    total: 150,
    last_page: 10,
    path: "/users",
    first_page_url: url(1),
    last_page_url: url(10),
    next_page_url: url(3),
    prev_page_url: url(1),
    links: [
      { url: url(2), label: "2", active: true },
      { url: url(3), page: 3, label: "Next", active: false },
      { url: null, label: "...", active: false },
    ],
  }
  const props = paginatorProps(paginator)
  expect(props.getPageHref?.(1)).toBe(url(1))
  expect(props.getPageHref?.(3)).toBe(url(3))
  expect(props.getPageHref?.(4)).toBe(url(4))
  expect(props.getPageHref?.(10)).toBe(url(10))
  render(<Pagination paginator={paginator} />)
  expect(screen.getByLabelText("Next").closest("a")).toHaveAttribute("href", url(3))
})

it("uses only known links when a paginator has no path or page query parameter", () => {
  const props = paginatorProps({ meta: { current_page: 2 }, links: { prev: "/users/1", next: "/users/3" } })
  expect(props.getPageHref?.(3)).toBe("/users/3")
  expect(props.getPageHref?.(4)).toBeUndefined()
})
