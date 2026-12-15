"use client"

import * as React from "react"
import { getBoundValue, Model, useBindTarget, useBoundModel, type ModelProp } from "../core/binding"
import { usePageQuery, usePageUrl } from "../core/page-url"
import { useSetting, useUi } from "../core/provider"
import { useFormsTranslation } from "../core/strings"
import { isNil, toFormString } from "../support/data"
import { nameToLabel } from "../support/str"
import { Button, LinkButton } from "./buttons"
import { useCan } from "./display"
import { Form, type FormProps } from "./form"
import { FormattedValue } from "./format"
import { Hidden, Input } from "./inputs"
import { Select2 } from "./select"

/** Joins class names, skipping empty ones. */
function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ") || undefined
}

/** `meta` of a Laravel API resource collection, or the top level of `paginator->toArray()`. */
export interface LaravelPaginationMeta {
  current_page: number
  per_page?: number | string
  total?: number
  last_page?: number
  from?: number | null
  to?: number | null
  path?: string
  first_page_url?: string | null
  last_page_url?: string | null
  next_page_url?: string | null
  prev_page_url?: string | null
  links?: LaravelPaginatorLink[] | LaravelResourceLinks
}

export interface LaravelPaginatorLink {
  url: string | null
  label: string
  active: boolean
  page?: number | null
}

/** `links` of a Laravel API resource collection. */
export interface LaravelResourceLinks {
  first?: string | null
  last?: string | null
  prev?: string | null
  next?: string | null
}

/** A Laravel API resource collection response: `{ data, meta, links }`. */
export interface LaravelResourceCollection {
  data?: unknown[]
  meta: LaravelPaginationMeta
  links?: LaravelResourceLinks
}

/** What the pagination needs, whatever shape the server sent. */
export interface PaginationInfo {
  page: number
  perPage: number
  /** Total rows. Unknown for Laravel's simple paginator. */
  total?: number
  lastPage?: number
  from?: number
  to?: number
  prevUrl?: string | null
  nextUrl?: string | null
  /**
   * The URL of a page, built from the URLs the server sent (keeping its query string and page
   * name), or from `path` when it sent none. Undefined when neither tells how to reach that page.
   */
  pageUrl?: (page: number) => string | undefined
}

function isResource(input: LaravelResourceCollection | LaravelPaginationMeta): input is LaravelResourceCollection {
  return "meta" in input && typeof input.meta === "object" && input.meta !== null
}

/** Page number of a `links[]` entry: Laravel 11+ sends `page`, older versions only the label. */
function linkPage(link: LaravelPaginatorLink) {
  if (typeof link.page === "number") return link.page
  return /^\d+$/.test(link.label.trim()) ? Number(link.label.trim()) : undefined
}

/**
 * Builds page URLs from the URLs a Laravel paginator sent. Those carry the query string
 * (`->withQueryString()`) and a custom `pageName`, which `path` alone loses: a page the server
 * listed uses its URL as is, any other swaps the page number in one of them.
 */
function serverPageUrl(known: Map<number, string>, path: string | undefined) {
  const absolute = (url: string) => /^[a-z][a-z\d+.-]*:/i.test(url)
  const build = (template: string, param: string, n: number) => {
    const url = new URL(template, "http://localhost")
    url.searchParams.set(param, String(n))
    return absolute(template) ? url.toString() : `${url.pathname}${url.search}${url.hash}`
  }
  // The page parameter is the one whose value tracks the page number in every known URL.
  let template: { url: string; param: string } | undefined
  const entries = [...known]
  const [first] = entries
  if (first) {
    const params = [...new URL(first[1], "http://localhost").searchParams.keys()]
    const param = params
      .filter((key) =>
        entries.every(([n, url]) => new URL(url, "http://localhost").searchParams.get(key) === String(n)),
      )
      .sort((a, b) => Number(b === "page") - Number(a === "page"))[0]
    if (param) template = { url: first[1], param }
  }
  if (!template && path) template = { url: path, param: "page" }
  if (!known.size && !template) return undefined
  return (n: number) => known.get(n) ?? (template ? build(template.url, template.param, n) : undefined)
}

/**
 * Reads a Laravel paginator (`->paginate()` / `->simplePaginate()` as JSON) or an
 * API resource collection (`{ data, meta, links }`) into one shape.
 */
export function normalizePagination(input: LaravelResourceCollection | LaravelPaginationMeta): PaginationInfo {
  const meta = isResource(input) ? input.meta : input
  const resourceLinks = isResource(input) ? input.links : Array.isArray(meta.links) ? undefined : meta.links
  const perPage = Number(meta.per_page ?? 25)
  const page = Number(meta.current_page)
  const lastPage =
    meta.last_page ?? (meta.total !== undefined ? Math.max(1, Math.ceil(meta.total / perPage)) : undefined)
  const prevUrl = resourceLinks?.prev ?? meta.prev_page_url ?? null
  const nextUrl = resourceLinks?.next ?? meta.next_page_url ?? null

  const known = new Map<number, string>()
  const add = (n: number | undefined, url: string | null | undefined) => {
    if (n !== undefined && url && !known.has(n)) known.set(n, url)
  }
  if (Array.isArray(meta.links)) for (const link of meta.links) add(linkPage(link), link.url)
  add(1, resourceLinks?.first ?? meta.first_page_url)
  add(lastPage, resourceLinks?.last ?? meta.last_page_url)
  add(page - 1, prevUrl)
  add(page + 1, nextUrl)

  return {
    page,
    perPage,
    total: meta.total,
    lastPage,
    from: meta.from ?? undefined,
    to: meta.to ?? undefined,
    prevUrl,
    nextUrl,
    pageUrl: serverPageUrl(known, meta.path),
  }
}

/** Numeric props for Onu Pagination from a Laravel paginator or API resource. */
export function paginatorProps(input: LaravelPaginationMeta | LaravelResourceCollection) {
  const { page, perPage, lastPage, total, nextUrl, pageUrl } = normalizePagination(input)
  return { page, perPage, lastPage, total, hasNextPage: !!nextUrl, getPageHref: pageUrl }
}

/** The browser's query string now, for event handlers. Rendering reads `usePageQuery()`. */
function currentQuery(): URLSearchParams {
  return new URLSearchParams(window.location.search)
}

/** Submits `form` with an extra field, like a clicked `<button name value>`. */
function submitWith(form: HTMLFormElement | null | undefined, name: string, value: string) {
  if (!form) return
  const input = document.createElement("input")
  input.type = "hidden"
  input.name = name
  input.value = value
  form.appendChild(input)
  form.requestSubmit()
  input.remove()
}

/* -------------------------------------------------------------------------- */
/* Table                                                                      */
/* -------------------------------------------------------------------------- */

/** The row selection of the surrounding `Table`, from `useTableSelection()`. */
export interface TableSelection {
  /** The table's `model`: the rows' checkboxes submit `<model>[]`. */
  model: string
  /** Ids of the checked rows. */
  selected: ReadonlySet<string>
  /** Ids of the rows that have an enabled checkbox (the rows on this page). */
  rows: ReadonlySet<string>
  /** Replaces the selection, e.g. `setSelected([])` to clear it or `setSelected(rows)` to select the page. */
  setSelected: (ids: Iterable<string>) => void
}

interface TableContextValue extends TableSelection {
  noCheckbox: boolean
  filterId: string
  toggle: (id: string, checked: boolean) => void
  register: (id: string) => () => void
}

const TableContext = React.createContext<TableContextValue | null>(null)

/**
 * The row selection of the surrounding `Table`, for content rendered inside it
 * (its `bulkForm`, `beforeTable`, rows, …): "3 selected", "select all 1,234".
 * `null` outside a table.
 */
export function useTableSelection(): TableSelection | null {
  const table = React.useContext(TableContext)
  return React.useMemo(
    () =>
      table ? { model: table.model, selected: table.selected, rows: table.rows, setSelected: table.setSelected } : null,
    [table],
  )
}

export interface TableProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** Name of the rows' checkboxes (`<model>[]`) and of the select-all group. */
  model?: string
  striped?: boolean
  /** Don't wrap the table in the bulk actions form. */
  noBulk?: boolean
  /** No row checkboxes. */
  noCheckbox?: boolean
  noPagination?: boolean
  /** Classes for the `<table>`. */
  tableClass?: string
  /** Id of the filter form that sortable headings submit. Default `filter`. */
  filterId?: string
  /** Bulk actions form content, e.g. `<BulkActions>` (Blade's `bulkForm` slot). */
  bulkForm?: React.ReactNode
  /** Action of the bulk actions form. */
  bulkFormAction?: string
  /** Extra props for the bulk actions form. */
  bulkFormProps?: Omit<FormProps, "action" | "children">
  beforeTable?: React.ReactNode
  beforeHeaders?: React.ReactNode
  /** Heading cells (`TableHeading`). */
  headers?: React.ReactNode
  afterHeaders?: React.ReactNode
  /** Rows (`TableRow`). The children are used when it is not set. */
  rows?: React.ReactNode
  afterTbody?: React.ReactNode
  pagination?: React.ReactNode
  children?: React.ReactNode
}

/**
 * `<x-forms::table>`: a listing table with select-all checkboxes (js-utilities'
 * `selectAllCheckbox`), sortable headings that submit the filter form
 * (`sortable`), and an optional bulk actions form around it.
 */
export function Table({
  model = "",
  striped,
  noBulk,
  noCheckbox = false,
  noPagination,
  tableClass,
  filterId = "filter",
  bulkForm,
  bulkFormAction,
  bulkFormProps,
  beforeTable,
  beforeHeaders,
  headers,
  afterHeaders,
  rows,
  afterTbody,
  pagination,
  children,
  className,
  ...props
}: TableProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const [selected, setSelected] = React.useState<Set<string>>(() => new Set())
  const [all, setAll] = React.useState<Set<string>>(() => new Set())

  // Stable callbacks: rows register in an effect that depends on `register`.
  const actions = React.useMemo(
    () => ({
      setSelected: (ids: Iterable<string>) => setSelected(new Set(ids)),
      toggle: (id: string, checked: boolean) =>
        setSelected((prev) => {
          const next = new Set(prev)
          if (checked) next.add(id)
          else next.delete(id)
          return next
        }),
      register: (id: string) => {
        setAll((prev) => new Set(prev).add(id))
        // A row that leaves (the next page) leaves the selection too.
        const without = (prev: Set<string>) => {
          if (!prev.has(id)) return prev
          const next = new Set(prev)
          next.delete(id)
          return next
        }
        return () => {
          setAll(without)
          setSelected(without)
        }
      },
    }),
    [],
  )

  const ctx = React.useMemo<TableContextValue>(
    () => ({ model, noCheckbox, filterId, selected, rows: all, ...actions }),
    [model, noCheckbox, filterId, selected, all, actions],
  )

  const allChecked = all.size > 0 && [...all].every((id) => selected.has(id))
  const someChecked = !allChecked && [...all].some((id) => selected.has(id))
  const toggleAll = (checked: boolean) => setSelected(checked ? new Set(all) : new Set())

  const table = (
    <>
      {beforeTable}
      <ui.Table
        data-form-sortable={`#${filterId}`}
        data-striped={striped || undefined}
        className={cn(striped && "[&_tbody_tr:nth-child(odd)]:bg-muted/50", tableClass)}
      >
        <ui.TableHeader>
          {beforeHeaders}
          <ui.TableRow>
            {noCheckbox ? null : (
              <ui.TableHead className="w-10">
                <ui.Checkbox
                  name=""
                  value=""
                  aria-label={t("select_all")}
                  checked={allChecked ? true : someChecked ? "indeterminate" : false}
                  onCheckedChange={(state) => toggleAll(state)}
                />
              </ui.TableHead>
            )}
            {headers}
          </ui.TableRow>
          {afterHeaders}
        </ui.TableHeader>
        <ui.TableBody>{rows ?? children}</ui.TableBody>
        {afterTbody}
      </ui.Table>
    </>
  )

  return (
    <TableContext.Provider value={ctx}>
      <div data-slot="forms-table" className={cn("w-full overflow-x-auto", className)} {...props}>
        {!noBulk && bulkForm ? (
          <Form {...bulkFormProps} action={bulkFormAction} summary={bulkFormProps?.summary ?? false}>
            <div className="p-4">{bulkForm}</div>
            {table}
          </Form>
        ) : (
          table
        )}
      </div>
      {noPagination ? null : pagination}
    </TableContext.Provider>
  )
}

export interface TableRowProps extends React.ComponentProps<"tr"> {
  /** Checkbox name: submits `<name>[]`. Default: the table's `model`. */
  name?: string
  rowId?: string
  /** Model the cells read from. */
  model?: unknown
  /** Value of the row checkbox. Default: `model.id`. */
  modelId?: string | number
  noCheckbox?: boolean
  disableCheckbox?: boolean
}

/** `<x-forms::table.row>`: a row with a selection checkbox, bound to its model. */
export function TableRow({
  name,
  rowId,
  model,
  modelId,
  noCheckbox,
  disableCheckbox,
  children,
  ...props
}: TableRowProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const table = React.useContext(TableContext)
  const bound = useBoundModel()
  const target = model ?? bound
  const key = toFormString(modelId ?? getBoundValue(target, "id"))
  const checkboxName = name || table?.model || ""
  const hideCheckbox = noCheckbox ?? table?.noCheckbox ?? false
  const generated = React.useId().replace(/:/g, "")
  const id = rowId || `${checkboxName ? `${checkboxName}-` : ""}${key || generated}-row`
  const register = table?.register
  const [own, setOwn] = React.useState(false)

  React.useEffect(() => {
    if (!register || hideCheckbox || disableCheckbox || !key) return
    return register(key)
  }, [register, hideCheckbox, disableCheckbox, key])

  const row = (
    <ui.TableRow id={id} data-state={table?.selected.has(key) ? "selected" : undefined} {...props}>
      {hideCheckbox ? null : (
        <ui.TableCell className="w-10">
          <ui.Checkbox
            id={`${id}-check`}
            name={`${checkboxName}[]`}
            value={key}
            disabled={disableCheckbox}
            aria-label={t("select_row", { name: key })}
            checked={table ? table.selected.has(key) : own}
            onCheckedChange={(state) => (table ? table.toggle(key, state) : setOwn(state))}
          />
        </ui.TableCell>
      )}
      {children}
    </ui.TableRow>
  )

  return model !== undefined ? <Model model={model}>{row}</Model> : row
}

export interface TableCellProps extends React.ComponentProps<"td"> {
  /** Attribute of the row's model to show. */
  name?: string
  /** Column label, used on small screens (`data-col`). Default: generated from `name`. */
  label?: string
  showLabel?: boolean
  value?: unknown
  model?: ModelProp
  multiline?: boolean
}

/** `<x-forms::table.cell>`: a cell showing a formatted value of the row's model. */
export function TableCell({
  name = "",
  label,
  showLabel = true,
  value,
  model,
  multiline,
  children,
  ...props
}: TableCellProps) {
  const ui = useUi()
  const { translate } = useFormsTranslation()
  const target = useBindTarget(model)
  const shown = value !== undefined ? value : name ? getBoundValue(target, name) : ""
  return (
    <ui.TableCell data-col={showLabel && name ? (label ?? translate(nameToLabel(name))) : undefined} {...props}>
      {children ?? <FormattedValue value={shown} multiline={multiline} arrays="inline" />}
    </ui.TableCell>
  )
}

export interface TableHeadingProps extends Omit<React.ComponentProps<"th">, "children"> {
  label?: React.ReactNode
  /** Sort field. Default: `name`. */
  sortable?: string
  name?: string
  children?: React.ReactNode
}

/**
 * `<x-forms::table.heading>`: a column heading. Sortable headings set the filter
 * form's `orderby` / `order` and submit it (or update the URL without a form).
 */
export function TableHeading({ label, colSpan, sortable, name, children, className, ...props }: TableHeadingProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const table = React.useContext(TableContext)
  const field = sortable || name
  const query = usePageQuery()
  const active = !!field && query.get("orderby") === field
  const order = (query.get("order") || "ASC").toUpperCase()
  const content = children ?? label

  if (!field) {
    return (
      <ui.TableHead colSpan={colSpan} className={className} {...props}>
        {content}
      </ui.TableHead>
    )
  }

  const sort = () => {
    const next = active && order === "ASC" ? "DESC" : "ASC"
    const form = document.getElementById(table?.filterId ?? "filter")
    if (form instanceof HTMLFormElement) {
      const set = (n: string, v: string) => {
        let input = form.querySelector<HTMLInputElement>(`[name="${n}"]`)
        if (!input) {
          input = document.createElement("input")
          input.type = "hidden"
          input.name = n
          form.appendChild(input)
        }
        input.value = v
      }
      set("orderby", field)
      set("order", next)
      form.requestSubmit()
    } else {
      const params = currentQuery()
      params.set("orderby", field)
      params.set("order", next)
      window.location.search = params.toString()
    }
  }

  return (
    <ui.TableHead
      colSpan={colSpan}
      aria-sort={active ? (order === "DESC" ? "descending" : "ascending") : "none"}
      data-sort-field={field}
      className={className}
      {...props}
    >
      <button
        type="button"
        onClick={sort}
        aria-label={typeof content === "string" ? t("sort_by", { label: content }) : undefined}
        className="gap-1 font-medium inline-flex items-center hover:text-foreground"
      >
        {content}
        <ui.Icon
          name={active ? (order === "DESC" ? "chevron-down" : "chevron-up") : "chevrons-up-down"}
          size="sm"
          className={cn(!active && "opacity-40")}
        />
      </button>
    </ui.TableHead>
  )
}

export interface TableEmptyRowProps extends React.ComponentProps<"td"> {
  /** Number of data columns (the checkbox column is added). */
  columns?: number
  noCheckbox?: boolean
}

/** `<x-forms::table.empty-row>`: one cell across the table, e.g. for `NoItems`. */
export function TableEmptyRow({ columns = 1, noCheckbox, children, ...props }: TableEmptyRowProps) {
  const ui = useUi()
  const table = React.useContext(TableContext)
  const hide = noCheckbox ?? table?.noCheckbox ?? false
  return (
    <ui.TableRow>
      <ui.TableCell colSpan={columns + (hide ? 0 : 1)} {...props}>
        {children}
      </ui.TableCell>
    </ui.TableRow>
  )
}

/* -------------------------------------------------------------------------- */
/* Bulk actions, filter, per page, search                                     */
/* -------------------------------------------------------------------------- */

export interface BulkActionsProps {
  /** Actions: value → label (`{ delete: "Delete", publish: "Publish" }`). */
  actions: Record<string, string>
  /** The listed model (kept for parity with Blade). */
  model?: string
  className?: string
}

/** `<x-forms::bulk-actions>`: an `action` select, an Apply button and the `redirect` back to this page. */
export function BulkActions({ actions, className }: BulkActionsProps) {
  const { t } = useFormsTranslation()
  const url = usePageUrl()
  if (!Object.keys(actions).length) return null
  return (
    <div className={cn("gap-2 flex flex-wrap items-end", className)}>
      <div className="w-full max-w-xs">
        <Select2
          name="action"
          options={actions}
          placeholder={t("bulk_action")}
          label={t("bulk_action")}
          showLabel={false}
          hideSearch
          required
          model={false}
        />
      </div>
      <Button type="submit" color="warning">
        {t("apply")}
      </Button>
      <Hidden name="redirect" value={url} model={false} />
    </div>
  )
}

/** `<x-forms::filter>`: the filter card, with the `orderby` / `order` fields sortable headings set. */
export function Filter({ children, className }: { children?: React.ReactNode; className?: string }) {
  const query = usePageQuery()
  return (
    <div data-slot="forms-filter" className={cn("p-4 rounded-lg border bg-card text-card-foreground", className)}>
      {children}
      <Hidden name="orderby" default={query.get("orderby") ?? undefined} />
      <Hidden name="order" default={query.get("order") ?? undefined} />
    </div>
  )
}

export interface FilterSubmitProps {
  /** URL of the "Clear" link. */
  cancelUrl: string
  /**
   * Export button(s), submitted as `download`: `true` (value `1`), a format, a list of
   * formats, or a format → label object for an export menu. A format is its own value.
   */
  export?: boolean | string | string[] | Record<string, string>
  /** Before the Filter button. */
  before?: React.ReactNode
  /** Before the Clear link. */
  after?: React.ReactNode
  children?: React.ReactNode
  className?: string
}

/** `<x-forms::filter-submit>`: Filter, Export and Clear. */
export function FilterSubmit({
  cancelUrl,
  export: exportProp = false,
  before,
  after,
  children,
  className,
}: FilterSubmitProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const id = React.useId()
  const exports =
    typeof exportProp === "string"
      ? { [exportProp]: exportProp }
      : Array.isArray(exportProp)
        ? Object.fromEntries(exportProp.map((format) => [format, format]))
        : exportProp && typeof exportProp === "object"
          ? exportProp
          : null
  const keys = exports ? Object.keys(exports) : []

  return (
    <div id={id} className={cn("gap-2 flex flex-wrap items-center", className)}>
      {before}
      <Button type="submit" color="primary">
        {t("filter")}
      </Button>
      {exports && keys.length ? (
        <ui.ButtonGroup orientation="horizontal">
          <ui.Button
            type="submit"
            color="secondary"
            name="download"
            value={keys[0]}
            startIcon="download"
            title={t("export_title")}
          >
            {t("export")}
          </ui.Button>
          {keys.length > 1 ? (
            <ui.ActionMenu
              label={t("export_options")}
              trigger={
                <ui.Button type="button" color="secondary" size="icon" aria-label={t("export_options")}>
                  <ui.Icon name="chevron-down" />
                </ui.Button>
              }
              items={keys.map((key) => ({
                label: exports[key],
                onSelect: () => submitWith(document.getElementById(id)?.closest("form"), "download", key),
              }))}
            />
          ) : null}
        </ui.ButtonGroup>
      ) : exportProp === true ? (
        <ui.Button type="submit" color="secondary" name="download" value="1" startIcon="download">
          {t("export")}
        </ui.Button>
      ) : null}
      {after}
      <LinkButton url={cancelUrl} color="light">
        {t("clear")}
      </LinkButton>
      {children}
    </div>
  )
}

export interface PerPageProps {
  /** Page sizes: a list, or value → label. */
  amounts?: number[] | Record<string, string | number>
  /** Current size. Default: `per_page` in the URL, else the `per_page` setting. */
  perPage?: number | string
  label?: React.ReactNode
  showLabel?: boolean
  className?: string
}

/** `<x-forms::per-page>`: the `per_page` select of a filter form. */
export function PerPage({ amounts = [10, 20, 50, 100, 500], perPage, label, showLabel, className }: PerPageProps) {
  const { t } = useFormsTranslation()
  const setting = useSetting<number>("per_page")
  const query = usePageQuery()
  const selected = toFormString(perPage ?? query.get("per_page") ?? setting ?? "")
  const options: Array<[string, string]> = Array.isArray(amounts)
    ? amounts.map((a) => [String(a), String(a)])
    : Object.entries(amounts).map(([k, v]) => [k, String(v)])
  if (selected && !options.some(([k]) => k === selected)) options.push([selected, selected])
  return (
    <Select2
      name="per_page"
      options={options}
      default={selected}
      model={false}
      label={label ?? t("per_page")}
      showLabel={showLabel}
      allowClear={false}
      hideSearch
      formGroupClass={className}
    />
  )
}

export interface SearchFormProps extends Omit<FormProps, "children" | "method" | "model"> {
  /** Search field name. Default `search`. */
  name?: string
  placeholder?: string
  method?: string
  /** Values for the field. Default: the URL query. */
  model?: unknown
}

/** `<x-forms::search-form>`: a GET form with one search field. */
export function SearchForm({
  name = "search",
  placeholder,
  method = "GET",
  model,
  className,
  ...props
}: SearchFormProps) {
  const { t } = useFormsTranslation()
  const query = usePageQuery()
  const values = model ?? Object.fromEntries(query)
  return (
    <Form {...props} method={method} model={values} summary={false} className={cn("search", className)}>
      <Input name={name} type="search" placeholder={placeholder ?? t("search_form_placeholder")} showLabel={false} />
    </Form>
  )
}

/* -------------------------------------------------------------------------- */
/* No items, pagination                                                       */
/* -------------------------------------------------------------------------- */

export interface NoItemsProps {
  className?: string
  /** URL of the "Create New" button. Default `#`. */
  createAction?: string
  /** The listed model (class name or object), checked with `authorize("create", model)`. */
  model?: unknown
  icon?: React.ReactNode
  /** Plural name used in the message. Default "items". */
  modelType?: string
  /** Show the create button. Default: `authorize("create", model)`. */
  showCreate?: boolean
  title?: React.ReactNode
  message?: React.ReactNode
  /** Replaces the create button (Blade's slot). */
  children?: React.ReactNode
}

/** `<x-forms::no-items>`: the empty state of a listing. */
export function NoItems({
  createAction = "#",
  model,
  icon,
  modelType,
  showCreate,
  title,
  message,
  children,
  className,
}: NoItemsProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const allowed = useCan(model ? "create" : undefined, model, undefined)
  const create = showCreate ?? allowed
  return (
    <ui.EmptyState
      className={className}
      icon={
        icon === undefined ? undefined : typeof icon === "string" && icon.includes(" ") ? (
          <i className={icon} aria-hidden="true" />
        ) : (
          icon
        )
      }
      title={isNil(title) ? t("no_items_title") : title}
      description={isNil(message) ? t("no_items_message", { model_type: modelType ?? t("items") }) : message}
      action={
        create
          ? (children ?? (
              <LinkButton url={createAction} startIcon="plus">
                {t("create_new")}
              </LinkButton>
            ))
          : undefined
      }
    />
  )
}

interface CursorPaginator {
  next_page_url?: string | null
  prev_page_url?: string | null
  next_cursor?: string | null
  prev_cursor?: string | null
}

export interface PaginationProps {
  /** A Laravel paginator, API resource collection or cursor paginator, as JSON. */
  paginator: LaravelPaginationMeta | LaravelResourceCollection | CursorPaginator
  /** Link of a page. Defaults to the server’s page URLs, then the current URL with `page` set. */
  getPageHref?: (page: number) => string
  /** Handle page changes yourself (pages become buttons). */
  onPageChange?: (page: number) => void
  className?: string
}

/**
 * The pagination partials: numbered pages for length-aware paginators, previous /
 * next for cursor paginators. Pages are links that keep the rest of the query string.
 */
export function Pagination({ paginator, getPageHref, onPageChange, className }: PaginationProps) {
  const ui = useUi()
  const { t } = useFormsTranslation()
  const query = usePageQuery()
  const p = paginator as CursorPaginator & Partial<LaravelPaginationMeta> & { meta?: LaravelPaginationMeta }
  const isCursor = !p.meta && p.current_page === undefined && ("next_cursor" in p || "next_page_url" in p)

  if (isCursor) {
    return (
      <nav aria-label={t("pagination")} className={cn("gap-2 flex justify-between", className)}>
        <LinkButton
          url={p.prev_page_url ?? undefined}
          color="light"
          disabled={!p.prev_page_url}
          startIcon="chevron-left"
        >
          {t("previous")}
        </LinkButton>
        <LinkButton
          url={p.next_page_url ?? undefined}
          color="light"
          disabled={!p.next_page_url}
          endIcon="chevron-right"
        >
          {t("next")}
        </LinkButton>
      </nav>
    )
  }

  const info = normalizePagination(paginator as LaravelResourceCollection | LaravelPaginationMeta)
  const href =
    getPageHref ??
    (onPageChange
      ? undefined
      : (page: number) => {
          const url = info.pageUrl?.(page)
          if (url) return url
          const params = new URLSearchParams(query)
          params.set("page", String(page))
          return `?${params.toString()}`
        })

  return (
    <ui.Pagination
      className={className}
      currentPage={info.page}
      lastPage={info.lastPage ?? 1}
      hrefFor={href}
      onPageChange={onPageChange}
    />
  )
}
