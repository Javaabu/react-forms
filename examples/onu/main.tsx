import { createRoot } from "react-dom/client"
import { OnuProvider, SaveBar } from "@javaabu/onu"
import dv from "@javaabu/onu/locales/dv"
import { load } from "@javaabu/i18n"

import { FormsProvider, mergeAdapters, useFormStatus } from "../../src"
import { onu } from "../../src/onu"
import { onuEditor } from "../../src/onu-editor"
import { Demo } from "../shared/demo"
import "./styles.css"

load(dv, { locale: "dv" })

const ui = mergeAdapters(onu, onuEditor)

function SaveActions() {
  const { processing, status } = useFormStatus()
  return <SaveBar saving={processing} status={status === "submitting" ? "idle" : status} dirty guard={false} />
}

function App() {
  return (
    <OnuProvider>
      <FormsProvider ui={ui} settings={{ max_upload_file_size: 10240, max_image_file_size: 2048 }}>
        <Demo title="@javaabu/forms with Onu" actions={<SaveActions />} />
      </FormsProvider>
    </OnuProvider>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
