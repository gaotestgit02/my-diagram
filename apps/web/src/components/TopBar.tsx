import { Link } from "react-router-dom";
import { store, useStore } from "../store/diagramStore";
import { exportPng } from "../canvas/renderer";
import { api } from "../api/client";

type Props = {
  onSaved?: () => void;
};

export default function TopBar({ onSaved }: Props) {
  const { name, saveStatus, elements, appState, diagramId } = useStore();

  async function downloadJson() {
    const payload = {
      type: "diagram-io",
      version: 1,
      name,
      elements,
      appState,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name || "diagram"}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    const dataUrl = exportPng(elements, appState.canvasBackground ?? "warm");
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${name || "diagram"}.png`;
    a.click();
  }

  function importJson() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data.elements)) {
        alert("Invalid diagram file");
        return;
      }
      store.replaceFromImport(data.elements, data.appState);
      if (typeof data.name === "string") store.setName(data.name);
    };
    input.click();
  }

  async function forceSave() {
    if (!diagramId) return;
    store.setSaveStatus("saving");
    try {
      await api.saveDiagram(diagramId, {
        name,
        elements,
        appState,
      });
      store.setSaveStatus("saved");
      onSaved?.();
    } catch {
      store.setSaveStatus("error");
    }
  }

  const statusLabel =
    saveStatus === "saving"
      ? "Saving…"
      : saveStatus === "saved"
        ? "Saved"
        : saveStatus === "error"
          ? "Save failed"
          : "Unsaved";

  return (
    <header className="topbar">
      <div className="topbar-left">
        <Link to="/" className="brand">
          diagram-io
        </Link>
        <input
          className="title-input"
          value={name}
          onChange={(e) => store.setName(e.target.value)}
          aria-label="Diagram name"
        />
        <span className={`save-status status-${saveStatus}`}>{statusLabel}</span>
      </div>
      <div className="topbar-actions">
        <button type="button" className="ghost-btn" onClick={() => store.undo()}>
          Undo
        </button>
        <button type="button" className="ghost-btn" onClick={() => store.redo()}>
          Redo
        </button>
        <button type="button" className="ghost-btn" onClick={importJson}>
          Import
        </button>
        <button type="button" className="ghost-btn" onClick={downloadJson}>
          JSON
        </button>
        <button type="button" className="ghost-btn" onClick={downloadPng}>
          PNG
        </button>
        <button type="button" className="primary-btn" onClick={forceSave}>
          Save
        </button>
      </div>
    </header>
  );
}
