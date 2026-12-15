import { createRoot } from "react-dom/client"
import { OnuProvider } from "@javaabu/onu"
import dv from "@javaabu/onu/locales/dv"
import { load } from "@javaabu/i18n"

import { FormsProvider, mergeAdapters } from "../../src"
import { onu } from "../../src/onu"
import { onuEditor } from "../../src/onu-editor"
import { Demo } from "../shared/demo"
import "./styles.css"

load(dv, { locale: "dv" })

const ui = mergeAdapters(onu, onuEditor)

function App() {
  return (
    <OnuProvider>
      <FormsProvider ui={ui} settings={{ max_upload_file_size: 10240, max_image_file_size: 2048 }}>
        <Demo title="@javaabu/forms with Onu" saveBar />
      </FormsProvider>
    </OnuProvider>
  )
}

createRoot(document.getElementById("root")!).render(<App />)
