import { textSizeFromFontSize } from "@diagram-io/shared";
import { store, useStore } from "../store/diagramStore";

const SIZES = [
  { id: "small" as const, label: "Small" },
  { id: "medium" as const, label: "Medium" },
  { id: "large" as const, label: "Large" },
];

export default function TextPanel() {
  const { appState, elements } = useStore();
  const selectedText = elements.filter(
    (el) => appState.selectedIds.includes(el.id) && el.type === "text",
  );
  const show = appState.currentTool === "text" || selectedText.length > 0;
  if (!show) return null;

  const active =
    selectedText.length > 0
      ? textSizeFromFontSize(selectedText[0].fontSize)
      : (appState.textSize ?? "medium");

  return (
    <aside className="style-panel text-panel" aria-label="Text options">
      <div className="style-group">
        <span className="style-title">Size</span>
        <div className="chip-row">
          {SIZES.map((size) => (
            <button
              key={size.id}
              type="button"
              className={active === size.id ? "chip active" : "chip"}
              onClick={() => store.setTextSize(size.id)}
            >
              {size.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
