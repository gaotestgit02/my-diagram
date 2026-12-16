import { useEffect, useRef, useState } from "react";
import type { DiagramElement, Point } from "@diagram-io/shared";
import { TEXT_FONT_SIZES } from "@diagram-io/shared";
import TextEditor from "../components/TextEditor";
import { store, useStore } from "../store/diagramStore";
import { drawScene, measureText } from "./renderer";
import {
  elementsInMarquee,
  getBounds,
  hitHandle,
  hitTestTop,
  normalizeRect,
  resizeElement,
  screenToWorld,
  seed,
  type Handle,
} from "./geometry";
import {
  clearArrowBinding,
  reconcileArrowBindings,
  setArrowWorldPoints,
  shapesForAnchorHints,
  snapPointToAnchor,
  tryBindArrowEnds,
  updateAllArrowBindings,
} from "./bindings";
import {
  hitArrowPoint,
  insertBendNear,
  ensureCurveMidpoint,
  moveArrowPoint,
} from "./arrowUtils";
import { expandSelectionToGroups, getGroupIds } from "./groups";

type DragMode =
  | { kind: "none" }
  | { kind: "pan"; lastX: number; lastY: number }
  | { kind: "draw"; start: Point; elementId: string }
  | { kind: "move"; start: Point; origins: Record<string, { x: number; y: number; points?: Point[] }> }
  | { kind: "resize"; handle: Handle; elementId: string }
  | { kind: "marquee"; start: Point; baseIds: string[] }
  | { kind: "point"; elementId: string; pointIndex: number };

type TextSession = {
  id: string;
  isNew: boolean;
  baseline: DiagramElement[];
};

export default function Canvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { elements, appState } = useStore();
  const dragRef = useRef<DragMode>({ kind: "none" });
  const spaceRef = useRef(false);
  const draftingRef = useRef<DiagramElement[]>([]);
  const baselineRef = useRef<DiagramElement[]>([]);
  const textSessionRef = useRef<TextSession | null>(null);
  const marqueeRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const anchorHintIdsRef = useRef<string[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [panning, setPanning] = useState(false);
  const [, setMarqueeTick] = useState(0);

  function cloneElements(els: DiagramElement[]) {
    return els.map((e) => ({ ...e, points: e.points?.map((p) => ({ ...p })) }));
  }

  function setAnchorHints(ids: string[]) {
    anchorHintIdsRef.current = ids;
    setMarqueeTick((n) => n + 1);
  }

  function redraw(skipId?: string | null) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const s = store.getSnapshot();
    drawScene(
      canvas,
      s.elements,
      s.appState.selectedIds,
      s.appState.scrollX,
      s.appState.scrollY,
      s.appState.zoom,
      skipId ?? editingId,
      marqueeRef.current,
      s.appState.canvasBackground ?? "warm",
      anchorHintIdsRef.current,
    );
  }

  useEffect(() => {
    redraw(editingId);
  }, [
    elements,
    appState.selectedIds,
    appState.scrollX,
    appState.scrollY,
    appState.zoom,
    appState.canvasBackground,
    editingId,
  ]);

  useEffect(() => {
    const onResize = () => redraw();
    window.addEventListener("resize", onResize);
    onResize();
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === "Space" && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        if (!spaceRef.current) {
          spaceRef.current = true;
          setSpaceHeld(true);
        }
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        spaceRef.current = false;
        setSpaceHeld(false);
      }
    };
    const blur = () => {
      spaceRef.current = false;
      setSpaceHeld(false);
      setPanning(false);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, []);

  function getLocal(e: React.PointerEvent | WheelEvent): Point {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function worldFromEvent(e: React.PointerEvent): Point {
    const local = getLocal(e);
    const { scrollX, scrollY, zoom } = store.getSnapshot().appState;
    return screenToWorld(local.x, local.y, scrollX, scrollY, zoom);
  }

  function createShape(
    type: DiagramElement["type"],
    start: Point,
    style: typeof appState.currentStyle,
  ): DiagramElement {
    const base = {
      id: store.newElementId(),
      type,
      x: start.x,
      y: start.y,
      width: 0,
      height: 0,
      angle: 0,
      strokeColor: style.strokeColor,
      fillColor: style.fillColor,
      strokeWidth: style.strokeWidth,
      roughness: style.roughness,
      seed: seed(),
      groupIds: [] as string[],
    };

    if (type === "line" || type === "arrow") {
      return {
        ...base,
        roughness: type === "arrow" ? "solid" : style.roughness,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 0 },
        ],
        ...(type === "arrow"
          ? { arrowhead: store.getSnapshot().appState.arrowhead ?? "end" }
          : {}),
      };
    }
    if (type === "freedraw") {
      return { ...base, points: [{ x: 0, y: 0 }] };
    }
    if (type === "text") {
      const fontSize =
        store.getSnapshot().appState.textFontSize ??
        TEXT_FONT_SIZES[store.getSnapshot().appState.textSize ?? "medium"];
      const size = measureText("", fontSize);
      return { ...base, width: size.width, height: size.height, text: "", fontSize };
    }
    return base;
  }

  function beginTextEdit(el: DiagramElement, isNew: boolean, baseline: DiagramElement[]) {
    textSessionRef.current = { id: el.id, isNew, baseline };
    setEditingId(el.id);
    store.setSelection([el.id]);
  }

  function updateEditingText(text: string, width: number, height: number) {
    const session = textSessionRef.current;
    if (!session) return;
    const s = store.getSnapshot();
    store.updateElementsLive(
      s.elements.map((el) => (el.id === session.id ? { ...el, text, width, height } : el)),
    );
  }

  function commitTextEdit() {
    const session = textSessionRef.current;
    if (!session) return;
    const s = store.getSnapshot();
    const el = s.elements.find((e) => e.id === session.id);
    textSessionRef.current = null;
    setEditingId(null);

    if (!el || !(el.text ?? "").trim()) {
      store.updateElementsLive(session.baseline);
      store.setSelection([]);
      return;
    }

    store.commitElements(s.elements, session.baseline);
    store.setSelection([el.id]);
    store.setTool("selection");
  }

  function cancelTextEdit() {
    const session = textSessionRef.current;
    if (!session) return;
    textSessionRef.current = null;
    setEditingId(null);
    store.updateElementsLive(session.baseline);
    store.setSelection([]);
    if (session.isNew) store.setTool("text");
  }

  function onPointerDown(e: React.PointerEvent) {
    if (textSessionRef.current || editingId) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    const s = store.getSnapshot();
    const world = worldFromEvent(e);
    const pan =
      e.button === 1 ||
      spaceRef.current ||
      (s.appState.currentTool === "selection" && e.altKey);

    if (pan || e.button === 1) {
      canvas.setPointerCapture(e.pointerId);
      dragRef.current = { kind: "pan", lastX: e.clientX, lastY: e.clientY };
      setPanning(true);
      return;
    }

    if (s.appState.currentTool === "text") {
      // Don't capture pointer — otherwise pointerup steals focus from the textarea
      e.preventDefault();
      const baseline = cloneElements(s.elements);
      const el = createShape("text", world, s.appState.currentStyle);
      store.updateElementsLive([...s.elements, el]);
      beginTextEdit(el, true, baseline);
      return;
    }

    canvas.setPointerCapture(e.pointerId);

    if (s.appState.currentTool === "selection") {
      const selected = s.elements.find((el) => s.appState.selectedIds.includes(el.id));
      if (selected && s.appState.selectedIds.length === 1) {
        if (selected.type === "arrow" || selected.type === "line") {
          const pointIndex = hitArrowPoint(selected, world.x, world.y, s.appState.zoom);
          if (pointIndex != null) {
            dragRef.current = { kind: "point", elementId: selected.id, pointIndex };
            baselineRef.current = cloneElements(s.elements);
            draftingRef.current = s.elements;
            return;
          }
        }
        const handle = hitHandle(selected, world.x, world.y, s.appState.zoom);
        if (handle) {
          dragRef.current = { kind: "resize", handle, elementId: selected.id };
          baselineRef.current = cloneElements(s.elements);
          draftingRef.current = s.elements;
          return;
        }
      }

      const hit = hitTestTop(s.elements, world.x, world.y);
      if (hit) {
        let ids: string[];
        if (e.shiftKey) {
          const hitGroup = expandSelectionToGroups(s.elements, [hit.id]);
          const allSelected = hitGroup.every((id) => s.appState.selectedIds.includes(id));
          ids = allSelected
            ? s.appState.selectedIds.filter((id) => !hitGroup.includes(id))
            : Array.from(new Set([...s.appState.selectedIds, ...hitGroup]));
        } else if (s.appState.selectedIds.includes(hit.id)) {
          // Keep multi-selection so the group can be moved together
          ids = s.appState.selectedIds;
        } else {
          ids = expandSelectionToGroups(s.elements, [hit.id]);
        }
        store.setSelection(ids);
        const origins: Record<string, { x: number; y: number; points?: Point[] }> = {};
        for (const el of s.elements) {
          if (ids.includes(el.id)) {
            origins[el.id] = {
              x: el.x,
              y: el.y,
              points: el.points?.map((p) => ({ ...p })),
            };
          }
        }
        dragRef.current = { kind: "move", start: world, origins };
        baselineRef.current = cloneElements(s.elements);
        draftingRef.current = s.elements;
      } else {
        const baseIds = e.shiftKey ? [...s.appState.selectedIds] : [];
        if (!e.shiftKey) store.setSelection([]);
        marqueeRef.current = { x: world.x, y: world.y, width: 0, height: 0 };
        dragRef.current = {
          kind: "marquee",
          start: world,
          baseIds,
        };
        setMarqueeTick((n) => n + 1);
      }
      return;
    }

    const type = s.appState.currentTool as DiagramElement["type"];
    let startPoint = world;
    let startBinding = null as DiagramElement["startBinding"];

    if (type === "arrow") {
      const snap = snapPointToAnchor(world, s.elements);
      startPoint = snap.point;
      startBinding = snap.binding;
      setAnchorHints(shapesForAnchorHints(s.elements, world).map((el) => el.id));
    }

    const el = createShape(type, startPoint, s.appState.currentStyle);
    if (type === "arrow") {
      el.startBinding = startBinding;
      el.endBinding = null;
    }
    baselineRef.current = cloneElements(s.elements);
    draftingRef.current = [...s.elements, el];
    store.updateElementsLive(draftingRef.current);
    dragRef.current = { kind: "draw", start: startPoint, elementId: el.id };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (textSessionRef.current) return;
    const drag = dragRef.current;
    const s = store.getSnapshot();

    if (drag.kind === "pan") {
      const dx = e.clientX - drag.lastX;
      const dy = e.clientY - drag.lastY;
      store.setCamera(s.appState.scrollX + dx, s.appState.scrollY + dy);
      dragRef.current = { kind: "pan", lastX: e.clientX, lastY: e.clientY };
      return;
    }

    const world = worldFromEvent(e);

    if (drag.kind === "none" && s.appState.currentTool === "arrow") {
      const hints = shapesForAnchorHints(s.elements, world).map((el) => el.id);
      const prev = anchorHintIdsRef.current.join(",");
      const next = hints.join(",");
      if (prev !== next) setAnchorHints(hints);
      else redraw();
      return;
    }

    if (drag.kind === "marquee") {
      const box = normalizeRect(drag.start.x, drag.start.y, world.x, world.y);
      marqueeRef.current = box;
      const hitIds = elementsInMarquee(s.elements, box).map((el) => el.id);
      store.setSelection(Array.from(new Set([...drag.baseIds, ...hitIds])));
      redraw();
      return;
    }

    if (drag.kind === "point") {
      const others = draftingRef.current.filter((e) => e.id !== drag.elementId);
      setAnchorHints(shapesForAnchorHints(others, world).map((el) => el.id));

      let next = draftingRef.current.map((el) => {
        if (el.id !== drag.elementId) return el;
        const last = (el.points?.length ?? 0) - 1;
        const isEnd = drag.pointIndex === 0 || drag.pointIndex === last;
        let target = world;
        let binding = null as DiagramElement["startBinding"];
        if (el.type === "arrow" && isEnd) {
          const snap = snapPointToAnchor(world, others);
          target = snap.point;
          binding = snap.binding;
        }
        let updated = moveArrowPoint(el, drag.pointIndex, target.x, target.y);
        if (el.type === "arrow") {
          if (drag.pointIndex === 0) {
            updated = { ...updated, startBinding: binding };
          } else if (drag.pointIndex === last) {
            updated = { ...updated, endBinding: binding };
          }
          updated = reconcileArrowBindings(updated, [...others, updated]);
        }
        return updated;
      });
      draftingRef.current = next;
      store.updateElementsLive(next);
      redraw();
      return;
    }

    if (drag.kind === "move") {
      const dx = world.x - drag.start.x;
      const dy = world.y - drag.start.y;
      let next = draftingRef.current.map((el) => {
        const o = drag.origins[el.id];
        if (!o) return el;
        let moved: DiagramElement = { ...el, x: o.x + dx, y: o.y + dy };
        // If the arrow itself moves without its bound shapes, detach those ends
        if (moved.type === "arrow") {
          if (moved.startBinding && !drag.origins[moved.startBinding.elementId]) {
            moved = clearArrowBinding(moved, "start");
          }
          if (moved.endBinding && !drag.origins[moved.endBinding.elementId]) {
            moved = clearArrowBinding(moved, "end");
          }
        }
        return moved;
      });
      next = updateAllArrowBindings(next);
      store.updateElementsLive(next);
      return;
    }

    if (drag.kind === "resize") {
      const next = updateAllArrowBindings(
        draftingRef.current.map((el) =>
          el.id === drag.elementId ? resizeElement(el, drag.handle, world.x, world.y) : el,
        ),
      );
      store.updateElementsLive(next);
      return;
    }

    if (drag.kind === "draw") {
      const next = draftingRef.current.map((el) => {
        if (el.id !== drag.elementId) return el;
        if (el.type === "freedraw") {
          const points = [...(el.points ?? []), { x: world.x - el.x, y: world.y - el.y }];
          return { ...el, points };
        }
        if (el.type === "line" || el.type === "arrow") {
          if (el.type === "arrow") {
            const others = draftingRef.current.filter((e) => e.id !== el.id);
            setAnchorHints(shapesForAnchorHints(others, world).map((sh) => sh.id));
            const snap = snapPointToAnchor(world, others);
            const startWorld = { x: el.x, y: el.y };
            let updated: DiagramElement = {
              ...setArrowWorldPoints(el, [startWorld, snap.point]),
              startBinding: el.startBinding ?? null,
              endBinding: snap.binding,
              roughness: "solid",
            };
            updated = reconcileArrowBindings(updated, [...others, updated]);
            return updated;
          }
          return {
            ...el,
            points: [
              { x: 0, y: 0 },
              { x: world.x - el.x, y: world.y - el.y },
            ],
            width: world.x - el.x,
            height: world.y - el.y,
            startBinding: null,
            endBinding: null,
          };
        }
        const n = normalizeRect(drag.start.x, drag.start.y, world.x, world.y);
        return { ...el, ...n };
      });
      draftingRef.current = next;
      store.updateElementsLive(next);
    }
  }

  function onPointerUp() {
    if (textSessionRef.current) {
      dragRef.current = { kind: "none" };
      return;
    }
    setAnchorHints([]);
    const drag = dragRef.current;
    const s = store.getSnapshot();

    if (drag.kind === "draw") {
      const el = s.elements.find((e) => e.id === drag.elementId);
      if (el) {
        const bounds = getBounds(el);
        const tooSmall =
          el.type !== "freedraw" &&
          el.type !== "line" &&
          el.type !== "arrow" &&
          bounds.width < 3 &&
          bounds.height < 3;
        const shortStroke = el.type === "freedraw" && (el.points?.length ?? 0) < 2;
        const shortArrow =
          (el.type === "arrow" || el.type === "line") &&
          Math.hypot(el.width, el.height) < 4;
        if (tooSmall || shortStroke || shortArrow) {
          store.updateElementsLive(baselineRef.current);
        } else {
          let finalElements = s.elements;
          if (el.type === "arrow") {
            finalElements = s.elements.map((e) => {
              if (e.id !== el.id) return e;
              // Keep straight (2 points) by default — only bend when user chooses Curved
              return tryBindArrowEnds({ ...e, roughness: "solid" }, s.elements);
            });
            finalElements = updateAllArrowBindings(finalElements);
          }
          store.commitElements(finalElements, baselineRef.current);
          store.setSelection([el.id]);
          store.setTool("selection");
        }
      }
    } else if (drag.kind === "move" || drag.kind === "resize") {
      store.commitElements(updateAllArrowBindings(s.elements), baselineRef.current);
    } else if (drag.kind === "point") {
      let next = s.elements;
      const el = s.elements.find((e) => e.id === drag.elementId);
      if (el?.type === "arrow") {
        next = s.elements.map((e) =>
          e.id === el.id ? tryBindArrowEnds(e, s.elements) : e,
        );
        next = updateAllArrowBindings(next);
      }
      store.commitElements(next, baselineRef.current);
    } else if (drag.kind === "marquee") {
      const box = marqueeRef.current;
      if (box) {
        const hitIds = elementsInMarquee(s.elements, box).map((el) => el.id);
        const combined = Array.from(new Set([...drag.baseIds, ...hitIds]));
        store.setSelection(expandSelectionToGroups(s.elements, combined));
      }
      marqueeRef.current = null;
      setMarqueeTick((n) => n + 1);
      redraw();
    }

    dragRef.current = { kind: "none" };
    setPanning(false);
  }

  function onDoubleClick(e: React.MouseEvent) {
    if (textSessionRef.current) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const local = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    const s = store.getSnapshot();
    const world = screenToWorld(
      local.x,
      local.y,
      s.appState.scrollX,
      s.appState.scrollY,
      s.appState.zoom,
    );
    const hit = hitTestTop(s.elements, world.x, world.y);
    if (hit?.type === "text") {
      dragRef.current = { kind: "none" };
      beginTextEdit(hit, false, cloneElements(s.elements));
      return;
    }
    // Double-click a grouped element to select it alone (enter group)
    if (hit && getGroupIds(hit).length > 0 && s.appState.selectedIds.length > 1) {
      dragRef.current = { kind: "none" };
      store.setSelection([hit.id]);
      store.setTool("selection");
      return;
    }
    if (hit?.type === "arrow") {
      dragRef.current = { kind: "none" };
      const baseline = cloneElements(s.elements);
      const next = s.elements.map((el) =>
        el.id === hit.id ? insertBendNear(ensureCurveMidpoint(el), world) : el,
      );
      store.commitElements(next, baseline);
      store.setSelection([hit.id]);
      store.setTool("selection");
    }
  }

  function onWheel(e: React.WheelEvent) {
    if (textSessionRef.current) return;
    e.preventDefault();
    const s = store.getSnapshot();
    const local = getLocal(e.nativeEvent);
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const nextZoom = Math.min(4, Math.max(0.2, s.appState.zoom * zoomFactor));
    const wx = (local.x - s.appState.scrollX) / s.appState.zoom;
    const wy = (local.y - s.appState.scrollY) / s.appState.zoom;
    const scrollX = local.x - wx * nextZoom;
    const scrollY = local.y - wy * nextZoom;
    store.setCamera(scrollX, scrollY, nextZoom);
  }

  const editingElement = editingId ? elements.find((el) => el.id === editingId) : null;
  const canvasCursor = panning ? "grabbing" : spaceHeld ? "grab" : undefined;

  return (
    <div className="canvas-stage">
      <canvas
        ref={canvasRef}
        className="board-canvas"
        style={canvasCursor ? { cursor: canvasCursor } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={onDoubleClick}
        onWheel={onWheel}
        onContextMenu={(e) => e.preventDefault()}
      />
      {editingElement && editingElement.type === "text" && (
        <TextEditor
          element={editingElement}
          zoom={appState.zoom}
          scrollX={appState.scrollX}
          scrollY={appState.scrollY}
          onChange={updateEditingText}
          onCommit={commitTextEdit}
          onCancel={cancelTextEdit}
        />
      )}
    </div>
  );
}
