import rough from "roughjs";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { DiagramElement } from "@diagram-io/shared";
import { getBounds, getHandles } from "./geometry";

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
      const a = el.points[0];
      const b = el.points[1];
      const x1 = el.x + a.x;
      const y1 = el.y + a.y;
      const x2 = el.x + b.x;
      const y2 = el.y + b.y;
      rc.line(x1, y1, x2, y2, o);
      if (el.type === "arrow") {
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const size = 12 + el.strokeWidth * 2;
        const p1 = {
          x: x2 - size * Math.cos(angle - Math.PI / 6),
          y: y2 - size * Math.sin(angle - Math.PI / 6),
        };
        const p2 = {
          x: x2 - size * Math.cos(angle + Math.PI / 6),
          y: y2 - size * Math.sin(angle + Math.PI / 6),
        };
        rc.line(x2, y2, p1.x, p1.y, o);
        rc.line(x2, y2, p2.x, p2.y, o);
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

  if (el.type !== "freedraw" && el.type !== "line" && el.type !== "arrow" && el.type !== "text") {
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

  // subtle grid
  ctx.save();
  ctx.fillStyle = "#f8f7f4";
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#e8e6e1";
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
  width = 1600,
  height = 900,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  drawScene(canvas, elements, [], width / 2, height / 2, 1);
  // re-center based on bounds
  if (elements.length === 0) return canvas.toDataURL("image/png");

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
  canvas.width = Math.max(200, Math.ceil(bw));
  canvas.height = Math.max(200, Math.ceil(bh));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f8f7f4";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(-minX + pad, -minY + pad);
  const rc = rough.canvas(canvas);
  for (const el of elements) {
    renderElement(rc, ctx, el);
  }
  return canvas.toDataURL("image/png");
}
