import { store, useStore } from "../store/diagramStore";

const STROKES = ["#1e1e1e", "#e03131", "#2f9e44", "#1971c2", "#f08c00", "#9c36b5"];
const FILLS = ["transparent", "#ffec99", "#b2f2bb", "#a5d8ff", "#ffc9c9", "#eebefa"];
const WIDTHS = [1, 2, 3, 5];

export default function StylePanel() {
  const { appState } = useStore();
  const style = appState.currentStyle;

  return (
    <aside className="style-panel">
      <div className="style-group">
        <span className="style-title">Stroke</span>
        <div className="swatches">
          {STROKES.map((c) => (
            <button
              key={c}
              type="button"
              className={style.strokeColor === c ? "swatch active" : "swatch"}
              style={{ background: c }}
              onClick={() => store.setStyle({ strokeColor: c })}
              aria-label={`Stroke ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="style-group">
        <span className="style-title">Fill</span>
        <div className="swatches">
          {FILLS.map((c) => (
            <button
              key={c}
              type="button"
              className={style.fillColor === c ? "swatch active" : "swatch"}
              style={{
                background:
                  c === "transparent"
                    ? "linear-gradient(45deg, #ddd 25%, #fff 25%, #fff 50%, #ddd 50%, #ddd 75%, #fff 75%)"
                    : c,
                backgroundSize: c === "transparent" ? "8px 8px" : undefined,
              }}
              onClick={() => store.setStyle({ fillColor: c })}
              aria-label={`Fill ${c}`}
            />
          ))}
        </div>
      </div>

      <div className="style-group">
        <span className="style-title">Width</span>
        <div className="chip-row">
          {WIDTHS.map((w) => (
            <button
              key={w}
              type="button"
              className={style.strokeWidth === w ? "chip active" : "chip"}
              onClick={() => store.setStyle({ strokeWidth: w })}
            >
              {w}px
            </button>
          ))}
        </div>
      </div>

      <div className="style-group">
        <span className="style-title">Style</span>
        <div className="chip-row">
          <button
            type="button"
            className={style.roughness === "rough" ? "chip active" : "chip"}
            onClick={() => store.setStyle({ roughness: "rough" })}
          >
            Rough
          </button>
          <button
            type="button"
            className={style.roughness === "solid" ? "chip active" : "chip"}
            onClick={() => store.setStyle({ roughness: "solid" })}
          >
            Solid
          </button>
        </div>
      </div>

      <div className="style-group">
        <span className="style-title">Canvas</span>
        <div className="chip-row">
          <button
            type="button"
            className={appState.canvasBackground !== "plain" ? "chip active" : "chip"}
            onClick={() => store.setCanvasBackground("warm")}
          >
            Warm
          </button>
          <button
            type="button"
            className={appState.canvasBackground === "plain" ? "chip active" : "chip"}
            onClick={() => store.setCanvasBackground("plain")}
          >
            Plain
          </button>
        </div>
      </div>
    </aside>
  );
}
