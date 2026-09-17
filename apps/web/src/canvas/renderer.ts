import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { CanvasBackground, DiagramElement } from "@diagram-io/shared";
import {
  getWorldPoints,
  sampleCurveThroughPoints,
  tangentAtEnd,
  tangentAtStart,
} from "./arrowUtils";
import { getBounds, getHandles } from "./geometry";

const BACKGROUNDS: Record<
  CanvasBackground,
  { fill: string; grid: string; showGrid: boolean }
> = {
  warm: { fill: "#f8f7f4", grid: "#e8e6e1", showGrid: true },
  plain: { fill: "#f8f7f4", grid: "#e8e6e1", showGrid: false },
};

function resolveBackground(value: string | undefined): (typeof BACKGROUNDS)[CanvasBackground] {
  if (value === "plain" || value === "white") return BACKGROUNDS.plain;
  return BACKGROUNDS.warm;
}

function opts(el: DiagramElement) {
  const solid = el.roughness === "solid";
  return {
    seed: el.seed,
    stroke: el.strokeColor,
    strokeWidth: el.strokeWidth,
    fill: el.fillColor === "transparent" ? undefined : el.fillColor,
    fillStyle: solid ? ("solid" as const) : ("hachure" as const),
    roughness: solid ? 0 : 1.2,
    bowing: solid ? 0 : 1,
  };
}

function drawArrowHead(
  rc: RoughCanvas,
  tip: { x: number; y: number },
  angle: number,
  strokeWidth: number,
  o: ReturnType<typeof opts>,
) {
  const size = 12 + strokeWidth * 2;
  const p1 = {
    x: tip.x - size * Math.cos(angle - Math.PI / 6),
    y: tip.y - size * Math.sin(angle - Math.PI / 6),
  };
  const p2 = {
    x: tip.x - size * Math.cos(angle + Math.PI / 6),
    y: tip.y - size * Math.sin(angle + Math.PI / 6),
  };
  rc.line(tip.x, tip.y, p1.x, p1.y, o);
  rc.line(tip.x, tip.y, p2.x, p2.y, o);
}

export function renderElement(rc: RoughCanvas, ctx: CanvasRenderingContext2D, el: DiagramElement) {
  const o = opts(el);

  switch (el.type) {
    case "rectangle":
      rc.rectangle(el.x, el.y, el.width, el.height, o);
      break;
    case "ellipse":
      rc.ellipse(el.x + el.width / 2, el.y + el.height / 2, el.width, el.height, o);
      break;
    case "diamond": {
      const cx = el.x + el.width / 2;
      const cy = el.y + el.height / 2;
      rc.polygon(
        [
          [cx, el.y],
          [el.x + el.width, cy],
          [cx, el.y + el.height],
          [el.x, cy],
        ],
        o,
      );
      break;
    }
    case "line":
    case "arrow": {
      if (!el.points || el.points.length < 2) break;
      const world = getWorldPoints(el);
      const sampled = sampleCurveThroughPoints(world, 20);
      const pathPts = sampled.map((p) => [p.x, p.y] as [number, number]);
      if (pathPts.length >= 2) {
        rc.linearPath(pathPts, { ...o, fill: undefined });
      }
      if (el.type === "arrow") {
        const head = el.arrowhead ?? "end";
        const end = world[world.length - 1];
        drawArrowHead(rc, end, tangentAtEnd(world), el.strokeWidth, o);
        if (head === "both") {
          const start = world[0];
          // head points outward opposite to travel direction
          drawArrowHead(rc, start, tangentAtStart(world) + Math.PI, el.strokeWidth, o);
        }
      }
      break;
    }
    case "freedraw": {
      if (!el.points || el.points.length < 2) break;
      const pts = el.points.map((p) => [el.x + p.x, el.y + p.y] as [number, number]);
      rc.linearPath(pts, { ...o, fill: undefined });
      break;
    }
    case "text": {
      ctx.save();
      ctx.fillStyle = el.strokeColor;
      ctx.font = `${el.fontSize ?? 24}px Caveat, cursive`;
      ctx.textBaseline = "top";
      const lines = (el.text ?? "").split("\n");
      lines.forEach((line, i) => {
        ctx.fillText(line, el.x, el.y + i * (el.fontSize ?? 24) * 1.2);
      });
      ctx.restore();
      break;
    }
  }
}

export function drawSelection(
  ctx: CanvasRenderingContext2D,
  el: DiagramElement,
  zoom: number,
) {
  const b = getBounds(el);
  ctx.save();
  ctx.strokeStyle = "#6965db";
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([4 / zoom, 4 / zoom]);
  ctx.strokeRect(b.x, b.y, b.width, b.height);
  ctx.setLineDash([]);

  if (el.type === "arrow" || el.type === "line") {
    const pts = getWorldPoints(el);
    const size = 8 / zoom;
    ctx.lineWidth = 1.5 / zoom;
    pts.forEach((p, i) => {
      const isMid = i > 0 && i < pts.length - 1;
      if (isMid) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, size * 0.65, 0, Math.PI * 2);
        ctx.fillStyle = "#6965db";
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.stroke();
      } else {
        ctx.fillStyle = "#fff";
        ctx.strokeStyle = "#6965db";
        ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
        ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);
      }
    });
  } else if (el.type !== "freedraw" && el.type !== "text") {
    const handles = getHandles(el);
    const size = 8 / zoom;
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#6965db";
    ctx.lineWidth = 1 / zoom;
    for (const p of Object.values(handles)) {
      ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
      ctx.strokeRect(p.x - size / 2, p.y - size / 2, size, size);
    }
  }
  ctx.restore();
}

export function measureText(text: string, fontSize: number): { width: number; height: number } {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const lines = text.length ? text.split("\n") : [""];
  const lineHeight = fontSize * 1.2;
  if (!ctx) {
    return {
      width: Math.max(40, (text.length || 1) * fontSize * 0.5),
      height: Math.max(lineHeight, lines.length * lineHeight),
    };
  }
  ctx.font = `${fontSize}px Caveat, cursive`;
  let width = 40;
  for (const line of lines) {
    width = Math.max(width, ctx.measureText(line || " ").width);
  }
  return { width: Math.ceil(width + 4), height: Math.ceil(lines.length * lineHeight) };
}

export function drawScene(
  canvas: HTMLCanvasElement,
  elements: DiagramElement[],
  selectedIds: string[],
  scrollX: number,
  scrollY: number,
  zoom: number,
  editingId?: string | null,
  marquee?: { x: number; y: number; width: number; height: number } | null,
  canvasBackground: CanvasBackground = "warm",
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const bg = resolveBackground(canvasBackground);
  ctx.save();
  ctx.fillStyle = bg.fill;
  ctx.fillRect(0, 0, w, h);
  if (bg.showGrid) {
    ctx.strokeStyle = bg.grid;
    ctx.lineWidth = 1;
    const grid = 20 * zoom;
    const ox = scrollX % grid;
    const oy = scrollY % grid;
    for (let x = ox; x < w; x += grid) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = oy; y < h; y += grid) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(scrollX, scrollY);
  ctx.scale(zoom, zoom);

  const rc = rough.canvas(canvas);
  for (const el of elements) {
    if (el.id === editingId) continue;
    renderElement(rc, ctx, el);
  }

  for (const el of elements) {
    if (el.id === editingId) continue;
    if (selectedIds.includes(el.id)) {
      drawSelection(ctx, el, zoom);
    }
  }

  if (marquee && (marquee.width > 0 || marquee.height > 0)) {
    ctx.save();
    ctx.fillStyle = "rgba(105, 101, 219, 0.12)";
    ctx.strokeStyle = "#6965db";
    ctx.lineWidth = 1 / zoom;
    ctx.fillRect(marquee.x, marquee.y, marquee.width, marquee.height);
    ctx.strokeRect(marquee.x, marquee.y, marquee.width, marquee.height);
    ctx.restore();
  }

  ctx.restore();
}

export function exportPng(
  elements: DiagramElement[],
  canvasBackground: CanvasBackground = "warm",
): string {
  const fill = resolveBackground(canvasBackground).fill;
  if (elements.length === 0) {
    const empty = document.createElement("canvas");
    empty.width = 400;
    empty.height = 300;
    const ctx = empty.getContext("2d")!;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, empty.width, empty.height);
    return empty.toDataURL("image/png");
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const b = getBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const pad = 40;
  const bw = maxX - minX + pad * 2;
  const bh = maxY - minY + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(200, Math.ceil(bw));
  canvas.height = Math.max(200, Math.ceil(bh));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(-minX + pad, -minY + pad);
  const rc = rough.canvas(canvas);
  for (const el of elements) {
    renderElement(rc, ctx, el);
  }
  return canvas.toDataURL("image/png");
}
