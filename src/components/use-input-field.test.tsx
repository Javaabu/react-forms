import { fireEvent, render, screen } from "@testing-library/react"

import { Date as DateField } from "./dates"
import { Form } from "./form"
import { Number as NumberField, Password, Text } from "./inputs"
import { Textarea } from "./textarea"
import { Wysiwyg } from "./wysiwyg"

describe("shared input behaviour", () => {
  it("restores each field's resolved starting value on reset without restoring a password", () => {
    const { container } = render(
      <Form
        model={{ title: "Model", amount: "12.5", date: "2026-06-12", password: "saved" }}
        old={{ title: "މާލެ", password: "previous" }}
      >
        <Text name="title" />
        <NumberField name="amount" />
        <DateField name="date" />
        <Textarea name="notes" default="ފޮތް" />
        <Wysiwyg name="body" default="<p>މާލެ</p>" />
        <Password name="password" />
      </Form>,
    )
    const form = container.querySelector("form")!
    const submitted = () => Object.fromEntries(new FormData(form))
    const initial = {
      title: "މާލެ",
      amount: "12.5",
      date: "2026-06-12",
      notes: "ފޮތް",
      body: "<p>މާލެ</p>",
      password: "",
    }
    expect(submitted()).toEqual(initial)
    const edited = {
      title: "އައްޑޫ",
      amount: "42",
      date: "2026-12-16",
      notes: "ނޯޓު",
      body: "<p>އައްޑޫ</p>",
      password: "typed",
    }
    for (const [name, value] of Object.entries(edited)) {
      fireEvent.change(screen.getByLabelText(new RegExp("^" + name + "$", "i")), { target: { value } })
    }
    expect(submitted()).toEqual(edited)
    fireEvent.reset(form)
    expect(submitted()).toEqual(initial)
  })

  it("keeps explicit empty and zero values ahead of old input and the model", () => {
    const { container } = render(
      <Form old={{ title: "މާލެ", amount: 12 }} model={{ notes: "ފޮތް", date: "2026-12-16" }}>
        <Text name="title" value="" />
        <NumberField name="amount" value={0} />
        <Textarea name="notes" value={null} />
        <DateField name="date" value={null} />
      </Form>,
    )
    expect(Object.fromEntries(new FormData(container.querySelector("form")!))).toEqual({
      title: "",
      amount: "0",
      notes: "",
      date: "",
    })
  })
})
