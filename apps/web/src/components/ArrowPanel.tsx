import { store, useStore } from "../store/diagramStore";

export default function ArrowPanel() {
  const { appState, elements } = useStore();
  const selectedArrows = elements.filter(
    (el) => appState.selectedIds.includes(el.id) && el.type === "arrow",
  );
  const show =
    appState.currentTool === "arrow" || selectedArrows.length > 0;
  if (!show) return null;

  const activeHead =
    selectedArrows[0]?.arrowhead ?? appState.arrowhead ?? "end";
  const isCurved = selectedArrows.some((el) => (el.points?.length ?? 0) > 2);

  return (
    <aside className="style-panel arrow-panel" aria-label="Arrow options">
      <div className="style-group">
        <span className="style-title">Arrowheads</span>
        <div className="chip-row">
          <button
            type="button"
            className={activeHead === "end" ? "chip active" : "chip"}
            onClick={() => store.setArrowhead("end")}
            title="Single arrowhead at the end"
          >
            Single →
          </button>
          <button
            type="button"
            className={activeHead === "both" ? "chip active" : "chip"}
            onClick={() => store.setArrowhead("both")}
            title="Arrowheads on both ends"
          >
            Double ↔
          </button>
        </div>
      </div>

      {selectedArrows.length > 0 && (
        <>
          <div className="style-group">
            <span className="style-title">Path</span>
            <div className="chip-row">
              <button
                type="button"
                className={!isCurved ? "chip active" : "chip"}
                onClick={() => store.makeSelectedArrowsStraight()}
              >
                Straight
              </button>
              <button
                type="button"
                className={isCurved ? "chip active" : "chip"}
                onClick={() => store.makeSelectedArrowsCurved()}
              >
                Curved
              </button>
            </div>
          </div>
          <div className="style-group">
            <span className="style-title">Bend points</span>
            <p className="panel-hint">Drag purple dots to shape the curve. Double-click the arrow to add a point.</p>
            <button
              type="button"
              className="chip full-chip"
              onClick={() => store.addBendToSelectedArrows()}
            >
              Add bend point
            </button>
          </div>
        </>
      )}

      {appState.currentTool === "arrow" && selectedArrows.length === 0 && (
        <p className="panel-hint">
          Hover a shape to see anchors. Green center sticks to the middle; hollow dots are side midpoints.
        </p>
      )}
    </aside>
  );
}
