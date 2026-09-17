import type { AnchorKind, ArrowBinding, DiagramElement, Point } from "@diagram-io/shared";
import { getBounds } from "./geometry";
import { getWorldPoints } from "./arrowUtils";

const BIND_THRESHOLD = 22;
const ANCHOR_SNAP = 16;

export type AnchorPoint = { kind: Exclude<AnchorKind, "auto">; point: Point };

export function isBindable(el: DiagramElement): boolean {
  return (
    el.type === "rectangle" ||
    el.type === "diamond" ||
    el.type === "ellipse" ||
    el.type === "text"
  );
}

export function shapeCenter(el: DiagramElement): Point {
  const b = getBounds(el);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

export function getShapeAnchors(el: DiagramElement): AnchorPoint[] {
  const b = getBounds(el);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  return [
    { kind: "center", point: { x: cx, y: cy } },
    { kind: "top", point: { x: cx, y: b.y } },
    { kind: "right", point: { x: b.x + b.width, y: cy } },
    { kind: "bottom", point: { x: cx, y: b.y + b.height } },
    { kind: "left", point: { x: b.x, y: cy } },
  ];
}

export function anchorWorldPoint(
  shape: DiagramElement,
  anchor: AnchorKind | undefined,
  toward?: Point,
): Point {
  const kind = anchor ?? "auto";
  if (kind === "auto") {
    return edgePointToward(shape, toward ?? { x: shape.x - 10, y: shape.y - 10 });
  }
  const found = getShapeAnchors(shape).find((a) => a.kind === kind);
  return found?.point ?? shapeCenter(shape);
}

/** Point on the shape outline in the direction of `toward`. */
export function edgePointToward(shape: DiagramElement, toward: Point): Point {
  const b = getBounds(shape);
  const cx = b.x + b.width / 2;
  const cy = b.y + b.height / 2;
  let dx = toward.x - cx;
  let dy = toward.y - cy;
  if (Math.abs(dx) < 0.001 && Math.abs(dy) < 0.001) {
    dy = -1;
  }

  if (shape.type === "ellipse") {
    const rx = Math.max(b.width / 2, 1);
    const ry = Math.max(b.height / 2, 1);
    const norm = Math.hypot(dx / rx, dy / ry) || 1;
    return {
      x: cx + (dx / rx / norm) * rx,
      y: cy + (dy / ry / norm) * ry,
    };
  }

  if (shape.type === "diamond") {
    const hw = Math.max(b.width / 2, 1);
    const hh = Math.max(b.height / 2, 1);
    const adx = Math.abs(dx);
    const ady = Math.abs(dy);
    const t = 1 / ((adx / hw || 0) + (ady / hh || 0) || 1);
    return { x: cx + dx * t, y: cy + dy * t };
  }

  const hw = Math.max(b.width / 2, 1);
  const hh = Math.max(b.height / 2, 1);
  const scaleX = Math.abs(dx) > 0.001 ? hw / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.001 ? hh / Math.abs(dy) : Infinity;
  const scale = Math.min(scaleX, scaleY);
  return { x: cx + dx * scale, y: cy + dy * scale };
}

export function findBindableNear(
  elements: DiagramElement[],
  point: Point,
  excludeIds: Set<string> = new Set(),
  threshold = BIND_THRESHOLD,
): DiagramElement | null {
  let best: DiagramElement | null = null;
  let bestScore = threshold;

  for (const el of elements) {
    if (!isBindable(el) || excludeIds.has(el.id)) continue;
    const b = getBounds(el);
    // Expand hit area slightly so anchors near edges are reachable
    const pad = ANCHOR_SNAP;
    const dx = Math.max(b.x - pad - point.x, 0, point.x - (b.x + b.width + pad));
    const dy = Math.max(b.y - pad - point.y, 0, point.y - (b.y + b.height + pad));
    const dist = Math.hypot(dx, dy);
    const score = dist === 0 ? -1 : dist;
    if (score < bestScore) {
      bestScore = score;
      best = el;
    }
  }
  return best;
}

/** Nearest explicit anchor under the cursor (center / sides). */
export function findNearestAnchor(
  elements: DiagramElement[],
  point: Point,
  excludeIds: Set<string> = new Set(),
  threshold = ANCHOR_SNAP,
): { element: DiagramElement; binding: ArrowBinding; point: Point } | null {
  let best: { element: DiagramElement; binding: ArrowBinding; point: Point; dist: number } | null =
    null;

  for (const el of elements) {
    if (!isBindable(el) || excludeIds.has(el.id)) continue;
    for (const anchor of getShapeAnchors(el)) {
      const dist = Math.hypot(anchor.point.x - point.x, anchor.point.y - point.y);
      if (dist <= threshold && (!best || dist < best.dist)) {
        best = {
          element: el,
          binding: { elementId: el.id, anchor: anchor.kind },
          point: anchor.point,
          dist,
        };
      }
    }
  }
  return best
    ? { element: best.element, binding: best.binding, point: best.point }
    : null;
}

/** Shapes that should show anchors while the pointer is nearby. */
export function shapesForAnchorHints(
  elements: DiagramElement[],
  point: Point,
  excludeIds: Set<string> = new Set(),
): DiagramElement[] {
  return elements.filter((el) => {
    if (!isBindable(el) || excludeIds.has(el.id)) return false;
    const b = getBounds(el);
    const pad = 36;
    return (
      point.x >= b.x - pad &&
      point.x <= b.x + b.width + pad &&
      point.y >= b.y - pad &&
      point.y <= b.y + b.height + pad
    );
  });
}

export function setArrowWorldPoints(
  el: DiagramElement,
  worldPoints: Point[],
): DiagramElement {
  if (worldPoints.length < 2) return el;
  const origin = worldPoints[0];
  const points = worldPoints.map((p) => ({
    x: p.x - origin.x,
    y: p.y - origin.y,
  }));
  const last = points[points.length - 1];
  return {
    ...el,
    x: origin.x,
    y: origin.y,
    points,
    width: last.x,
    height: last.y,
  };
}

function bindingPoint(
  binding: ArrowBinding,
  shape: DiagramElement,
  toward: Point,
): Point {
  return anchorWorldPoint(shape, binding.anchor ?? "auto", toward);
}

export function reconcileArrowBindings(
  arrow: DiagramElement,
  elements: DiagramElement[],
): DiagramElement {
  if (arrow.type !== "arrow") return arrow;
  if (!arrow.startBinding && !arrow.endBinding) return arrow;

  const byId = new Map(elements.map((e) => [e.id, e]));
  const world = getWorldPoints(arrow);
  if (world.length < 2) return arrow;

  let startBinding = arrow.startBinding ?? null;
  let endBinding = arrow.endBinding ?? null;

  if (
    startBinding &&
    (!byId.get(startBinding.elementId) || !isBindable(byId.get(startBinding.elementId)!))
  ) {
    startBinding = null;
  }
  if (
    endBinding &&
    (!byId.get(endBinding.elementId) || !isBindable(byId.get(endBinding.elementId)!))
  ) {
    endBinding = null;
  }
  if (!startBinding && !endBinding) {
    return { ...arrow, startBinding: null, endBinding: null };
  }

  const midWorld = world.slice(1, -1);
  let start = world[0];
  let end = world[world.length - 1];

  const endToward = (): Point => {
    if (startBinding) {
      const s = byId.get(startBinding.elementId)!;
      return anchorWorldPoint(s, startBinding.anchor ?? "auto", end);
    }
    if (midWorld.length) return midWorld[midWorld.length - 1];
    return start;
  };
  const startToward = (): Point => {
    if (endBinding) {
      const s = byId.get(endBinding.elementId)!;
      return anchorWorldPoint(s, endBinding.anchor ?? "auto", start);
    }
    if (midWorld.length) return midWorld[0];
    return end;
  };

  if (endBinding) {
    end = bindingPoint(endBinding, byId.get(endBinding.elementId)!, endToward());
  }
  if (startBinding) {
    start = bindingPoint(startBinding, byId.get(startBinding.elementId)!, startToward());
  }
  if (endBinding) {
    end = bindingPoint(endBinding, byId.get(endBinding.elementId)!, start);
  }
  if (startBinding) {
    start = bindingPoint(startBinding, byId.get(startBinding.elementId)!, end);
  }

  return {
    ...setArrowWorldPoints(arrow, [start, ...midWorld, end]),
    startBinding,
    endBinding,
  };
}

export function updateAllArrowBindings(elements: DiagramElement[]): DiagramElement[] {
  let next = elements.map((el) =>
    el.type === "arrow" ? reconcileArrowBindings(el, elements) : el,
  );
  next = next.map((el) => (el.type === "arrow" ? reconcileArrowBindings(el, next) : el));
  return next;
}

function bindEndAt(
  point: Point,
  elements: DiagramElement[],
  exclude: Set<string>,
): ArrowBinding | null {
  const exact = findNearestAnchor(elements, point, exclude);
  if (exact) return exact.binding;
  // Fallback: near shape but not on an anchor → auto edge
  const shape = findBindableNear(elements, point, exclude);
  return shape ? { elementId: shape.id, anchor: "auto" } : null;
}

export function tryBindArrowEnds(
  arrow: DiagramElement,
  elements: DiagramElement[],
): DiagramElement {
  if (arrow.type !== "arrow" || !arrow.points || arrow.points.length < 2) return arrow;
  const world = getWorldPoints(arrow);
  const exclude = new Set([arrow.id]);

  let startBinding = bindEndAt(world[0], elements, exclude);
  let endBinding = bindEndAt(world[world.length - 1], elements, exclude);

  if (startBinding && endBinding && startBinding.elementId === endBinding.elementId) {
    const shape = elements.find((e) => e.id === startBinding!.elementId)!;
    const c = shapeCenter(shape);
    const startDist = Math.hypot(world[0].x - c.x, world[0].y - c.y);
    const endDist = Math.hypot(
      world[world.length - 1].x - c.x,
      world[world.length - 1].y - c.y,
    );
    if (startDist <= endDist) endBinding = null;
    else startBinding = null;
  }

  return reconcileArrowBindings({ ...arrow, startBinding, endBinding }, elements);
}

/** Snap a free endpoint to the nearest anchor while dragging. */
export function snapPointToAnchor(
  point: Point,
  elements: DiagramElement[],
  excludeIds: Set<string> = new Set(),
): { point: Point; binding: ArrowBinding | null } {
  const hit = findNearestAnchor(elements, point, excludeIds);
  if (hit) return { point: hit.point, binding: hit.binding };
  return { point, binding: null };
}

export function clearArrowBinding(
  arrow: DiagramElement,
  which: "start" | "end" | "both",
): DiagramElement {
  if (which === "both") return { ...arrow, startBinding: null, endBinding: null };
  if (which === "start") return { ...arrow, startBinding: null };
  return { ...arrow, endBinding: null };
}

export function clearBindingsToDeleted(
  elements: DiagramElement[],
  deletedIds: Set<string>,
): DiagramElement[] {
  return elements.map((el) => {
    if (el.type !== "arrow") return el;
    let next = el;
    if (el.startBinding && deletedIds.has(el.startBinding.elementId)) {
      next = { ...next, startBinding: null };
    }
    if (el.endBinding && deletedIds.has(el.endBinding.elementId)) {
      next = { ...next, endBinding: null };
    }
    return next;
  });
}
