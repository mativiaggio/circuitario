import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { ReactFlowProvider } from "@xyflow/react";
import { Editor } from "./editor/Editor";
import { moduloElectricidad } from "./modulos/electricidad";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ReactFlowProvider>
      <Editor modulo={moduloElectricidad} />
    </ReactFlowProvider>
  </StrictMode>,
);
