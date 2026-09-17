import type { ToolType } from "@diagram-io/shared";
import { store, useStore } from "../store/diagramStore";

const TOOLS: { id: ToolType; label: string; key: string }[] = [
  { id: "selection", label: "Select", key: "V" },
  { id: "rectangle", label: "Rect", key: "R" },
  { id: "diamond", label: "Diamond", key: "D" },
  { id: "ellipse", label: "Ellipse", key: "O" },
  { id: "arrow", label: "Arrow", key: "A" },
  { id: "line", label: "Line", key: "L" },
  { id: "freedraw", label: "Draw", key: "P" },
  { id: "text", label: "Text", key: "T" },
];

export default function Toolbar() {
  const { appState } = useStore();

  return (
    <div className="toolbar" role="toolbar" aria-label="Drawing tools">
      {TOOLS.map((tool) => (
        <button
          key={tool.id}
          type="button"
          className={appState.currentTool === tool.id ? "tool active" : "tool"}
          title={`${tool.label} (${tool.key})`}
          onClick={() => store.setTool(tool.id)}
        >
          <span className="tool-label">{tool.label}</span>
          <kbd>{tool.key}</kbd>
        </button>
      ))}
    </div>
  );
}
