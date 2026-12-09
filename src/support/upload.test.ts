import { uploadErrorMessage } from "./upload"

it("prefers the uploaded field, then another field, then the general message", () => {
  const payload = { errors: { title: "Required", "files.0": ["ފައިލް"] }, message: "Invalid" }
  expect(uploadErrorMessage(payload, "files[0]")).toBe("ފައިލް")
  expect(uploadErrorMessage(payload, "photo")).toBe("Required")
  expect(uploadErrorMessage({ ...payload, errors: {} }, "photo")).toBe("Invalid")
})
