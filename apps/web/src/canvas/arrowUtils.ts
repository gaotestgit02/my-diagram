import type { DiagramElement, Point } from "@diagram-io/shared";

/** Absolute world-space points for line/arrow elements. */
export function getWorldPoints(el: DiagramElement): Point[] {
  if (!el.points || el.points.length === 0) return [];
  return el.points.map((p) => ({ x: el.x + p.x, y: el.y + p.y }));
}

/** Sample a smooth curve through the control points (quadratic midpoints). */
export function sampleCurveThroughPoints(points: Point[], segmentsPerSpan = 16): Point[] {
  if (points.length < 2) return points.slice();
  if (points.length === 2) return [points[0], points[1]];

  const out: Point[] = [];
  // Convert polyline control points into quadratic bezier spans via midpoints
  const mids: Point[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    mids.push({
      x: (points[i].x + points[i + 1].x) / 2,
      y: (points[i].y + points[i + 1].y) / 2,
    });
  }

  out.push(points[0]);
  for (let i = 0; i < points.length - 2; i++) {
    const ctrl = points[i + 1];
    const end = i === points.length - 3 ? points[points.length - 1] : mids[i + 1];
    const start = i === 0 ? points[0] : mids[i];
    for (let s = 1; s <= segmentsPerSpan; s++) {
      const t = s / segmentsPerSpan;
      const u = 1 - t;
      out.push({
        x: u * u * start.x + 2 * u * t * ctrl.x + t * t * end.x,
        y: u * u * start.y + 2 * u * t * ctrl.y + t * t * end.y,
      });
    }
  }
  return out;
}

export function tangentAtEnd(points: Point[]): number {
  const sampled = sampleCurveThroughPoints(points, 12);
  if (sampled.length < 2) return 0;
  const a = sampled[sampled.length - 2];
  const b = sampled[sampled.length - 1];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function tangentAtStart(points: Point[]): number {
  const sampled = sampleCurveThroughPoints(points, 12);
  if (sampled.length < 2) return 0;
  const a = sampled[0];
  const b = sampled[1];
  return Math.atan2(b.y - a.y, b.x - a.x);
}

export function ensureCurveMidpoint(el: DiagramElement): DiagramElement {
  const pts = el.points ?? [];
  if (pts.length >= 3) return el;
  if (pts.length < 2) return el;
  const mid = {
    x: (pts[0].x + pts[1].x) / 2,
    y: (pts[0].y + pts[1].y) / 2,
  };
  return { ...el, points: [pts[0], mid, pts[1]] };
}

export function straightenArrow(el: DiagramElement): DiagramElement {
  const pts = el.points ?? [];
  if (pts.length <= 2) return el;
  return { ...el, points: [pts[0], pts[pts.length - 1]] };
}

export function addBendPoint(el: DiagramElement): DiagramElement {
  const pts = el.points ?? [];
  if (pts.length < 2) return el;
  // Insert in the middle of the longest segment
  let bestI = 0;
  let bestLen = -1;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    if (len > bestLen) {
      bestLen = len;
      bestI = i;
    }
  }
  const mid = {
    x: (pts[bestI].x + pts[bestI + 1].x) / 2,
    y: (pts[bestI].y + pts[bestI + 1].y) / 2,
  };
  const next = [...pts.slice(0, bestI + 1), mid, ...pts.slice(bestI + 1)];
  return { ...el, points: next };
}

export function insertBendNear(
  el: DiagramElement,
  world: Point,
): DiagramElement {
  const pts = getWorldPoints(el);
  if (pts.length < 2) return el;
  let bestI = 0;
  let bestDist = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = distToSegmentLocal(world, pts[i], pts[i + 1]);
    if (d < bestDist) {
      bestDist = d;
      bestI = i;
    }
  }
  const rel = { x: world.x - el.x, y: world.y - el.y };
  const local = el.points ?? [];
  const next = [...local.slice(0, bestI + 1), rel, ...local.slice(bestI + 1)];
  return { ...el, points: next };
}

function distToSegmentLocal(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export function hitArrowPoint(
  el: DiagramElement,
  wx: number,
  wy: number,
  zoom: number,
): number | null {
  if (el.type !== "arrow" && el.type !== "line") return null;
  const size = 8 / zoom;
  const pts = getWorldPoints(el);
  for (let i = 0; i < pts.length; i++) {
    if (Math.abs(wx - pts[i].x) <= size && Math.abs(wy - pts[i].y) <= size) return i;
  }
  return null;
}

export function moveArrowPoint(
  el: DiagramElement,
  index: number,
  wx: number,
  wy: number,
): DiagramElement {
  if (!el.points || index < 0 || index >= el.points.length) return el;
  const points = el.points.map((p, i) =>
    i === index ? { x: wx - el.x, y: wy - el.y } : { ...p },
  );
  return { ...el, points, width: points[points.length - 1].x, height: points[points.length - 1].y };
}
