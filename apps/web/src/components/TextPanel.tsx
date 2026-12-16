import {
  TEXT_FONT_SIZE_MAX,
  TEXT_FONT_SIZE_MIN,
  TEXT_FONT_SIZES,
} from "@diagram-io/shared";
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

  const currentFontSize =
    selectedText.length > 0
      ? (selectedText[0]!.fontSize ?? TEXT_FONT_SIZES.medium)
      : (appState.textFontSize ?? TEXT_FONT_SIZES[appState.textSize ?? "medium"]);

  const activePreset = SIZES.find((size) => TEXT_FONT_SIZES[size.id] === currentFontSize)?.id;

  return (
    <aside className="style-panel text-panel" aria-label="Text options">
      <div className="style-group">
        <span className="style-title">Size</span>
        <div className="chip-row">
          {SIZES.map((size) => (
            <button
              key={size.id}
              type="button"
              className={activePreset === size.id ? "chip active" : "chip"}
              onClick={() => store.setTextSize(size.id)}
            >
              {size.label}
            </button>
          ))}
        </div>
        <label className="text-size-slider">
          <span className="text-size-slider-value">{currentFontSize}px</span>
          <input
            type="range"
            min={TEXT_FONT_SIZE_MIN}
            max={TEXT_FONT_SIZE_MAX}
            step={1}
            value={currentFontSize}
            aria-label="Fine-tune text size"
            onPointerDown={() => store.beginTextFontSizeGesture()}
            onInput={(e) => store.setTextFontSize(Number(e.currentTarget.value), false)}
            onChange={(e) => store.setTextFontSize(Number(e.currentTarget.value), true)}
          />
        </label>
      </div>
    </aside>
  );
}
