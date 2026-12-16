import type { DiagramElement, Point } from "@diagram-io/shared";
import { getWorldPoints, sampleCurveThroughPoints } from "./arrowUtils";

export function uid(): string {
  return crypto.randomUUID();
}

export function seed(): number {
  return Math.floor(Math.random() * 2 ** 31);
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number) {
  const x = Math.min(x1, x2);
  const y = Math.min(y1, y2);
  const width = Math.abs(x2 - x1);
  const height = Math.abs(y2 - y1);
  return { x, y, width, height };
}

export function getBounds(el: DiagramElement): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  if (el.type === "freedraw" && el.points && el.points.length > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of el.points) {
      minX = Math.min(minX, el.x + p.x);
      minY = Math.min(minY, el.y + p.y);
      maxX = Math.max(maxX, el.x + p.x);
      maxY = Math.max(maxY, el.y + p.y);
    }
    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }

  if ((el.type === "line" || el.type === "arrow") && el.points && el.points.length >= 2) {
    const xs = el.points.map((p) => el.x + p.x);
    const ys = el.points.map((p) => el.y + p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const maxX = Math.max(...xs);
    const maxY = Math.max(...ys);
    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }

  return {
    x: Math.min(el.x, el.x + el.width),
    y: Math.min(el.y, el.y + el.height),
    width: Math.abs(el.width) || 1,
    height: Math.abs(el.height) || 1,
  };
}

export function pointInRect(
  px: number,
  py: number,
  x: number,
  y: number,
  w: number,
  h: number,
  pad = 0,
): boolean {
  return px >= x - pad && px <= x + w + pad && py >= y - pad && py <= y + h + pad;
}

export function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) {
    return Math.hypot(p.x - a.x, p.y - a.y);
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function rectsIntersect(
  a: { x: number; y: number; width: number; height: number },
  b: { x: number; y: number; width: number; height: number },
): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export function elementsInMarquee(
  elements: DiagramElement[],
  marquee: { x: number; y: number; width: number; height: number },
): DiagramElement[] {
  if (marquee.width < 1 && marquee.height < 1) return [];
  return elements.filter((el) => rectsIntersect(getBounds(el), marquee));
}

export function hitTest(el: DiagramElement, wx: number, wy: number, pad = 6): boolean {
  const bounds = getBounds(el);

  if (el.type === "text") {
    return pointInRect(wx, wy, bounds.x, bounds.y, bounds.width, bounds.height, pad);
  }

  if (el.type === "freedraw" && el.points) {
    for (let i = 1; i < el.points.length; i++) {
      const a = { x: el.x + el.points[i - 1].x, y: el.y + el.points[i - 1].y };
      const b = { x: el.x + el.points[i].x, y: el.y + el.points[i].y };
      if (distToSegment({ x: wx, y: wy }, a, b) <= pad + el.strokeWidth) return true;
    }
    return false;
  }

  if ((el.type === "line" || el.type === "arrow") && el.points && el.points.length >= 2) {
    const world = getWorldPoints(el);
    const sampled = sampleCurveThroughPoints(world, 12);
    for (let i = 1; i < sampled.length; i++) {
      if (distToSegment({ x: wx, y: wy }, sampled[i - 1], sampled[i]) <= pad + el.strokeWidth) {
        return true;
      }
    }
    return false;
  }

  if (el.type === "ellipse") {
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    const rx = bounds.width / 2 + pad;
    const ry = bounds.height / 2 + pad;
    if (rx === 0 || ry === 0) return false;
    const nx = (wx - cx) / rx;
    const ny = (wy - cy) / ry;
    return nx * nx + ny * ny <= 1;
  }

  if (el.type === "diamond") {
    const cx = bounds.x + bounds.width / 2;
    const cy = bounds.y + bounds.height / 2;
    const dx = Math.abs(wx - cx) / (bounds.width / 2 + pad);
    const dy = Math.abs(wy - cy) / (bounds.height / 2 + pad);
    return dx + dy <= 1;
  }

  return pointInRect(wx, wy, bounds.x, bounds.y, bounds.width, bounds.height, pad);
}

export function hitTestTop(
  elements: DiagramElement[],
  wx: number,
  wy: number,
): DiagramElement | null {
  for (let i = elements.length - 1; i >= 0; i--) {
    if (hitTest(elements[i], wx, wy)) return elements[i];
  }
  return null;
}

export type Handle = "nw" | "ne" | "sw" | "se";

export function getHandles(el: DiagramElement): Record<Handle, Point> {
  const b = getBounds(el);
  return {
    nw: { x: b.x, y: b.y },
    ne: { x: b.x + b.width, y: b.y },
    sw: { x: b.x, y: b.y + b.height },
    se: { x: b.x + b.width, y: b.y + b.height },
  };
}

export function hitHandle(el: DiagramElement, wx: number, wy: number, zoom: number): Handle | null {
  const size = 8 / zoom;
  const handles = getHandles(el);
  for (const [name, p] of Object.entries(handles) as [Handle, Point][]) {
    if (Math.abs(wx - p.x) <= size && Math.abs(wy - p.y) <= size) return name;
  }
  return null;
}

export function resizeElement(
  el: DiagramElement,
  handle: Handle,
  wx: number,
  wy: number,
): DiagramElement {
  if (el.type === "freedraw" || el.type === "line" || el.type === "arrow" || el.type === "text") {
    return el;
  }

  const b = getBounds(el);
  let { x, y, width, height } = b;

  if (handle.includes("w")) {
    width = x + width - wx;
    x = wx;
  }
  if (handle.includes("e")) {
    width = wx - x;
  }
  if (handle.includes("n")) {
    height = y + height - wy;
    y = wy;
  }
  if (handle.includes("s")) {
    height = wy - y;
  }

  const n = normalizeRect(x, y, x + width, y + height);
  return { ...el, x: n.x, y: n.y, width: Math.max(4, n.width), height: Math.max(4, n.height) };
}

export function duplicateElement(el: DiagramElement, offset = 16): DiagramElement {
  return {
    ...el,
    id: uid(),
    x: el.x + offset,
    y: el.y + offset,
    seed: seed(),
    points: el.points ? el.points.map((p) => ({ ...p })) : undefined,
    groupIds: el.groupIds ? [...el.groupIds] : [],
    startBinding: null,
    endBinding: null,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  scrollX: number,
  scrollY: number,
  zoom: number,
): Point {
  return {
    x: (sx - scrollX) / zoom,
    y: (sy - scrollY) / zoom,
  };
}
