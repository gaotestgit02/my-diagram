import { z } from "zod";

export const ToolTypeSchema = z.enum([
  "selection",
  "rectangle",
  "diamond",
  "ellipse",
  "arrow",
  "line",
  "freedraw",
  "text",
]);
export type ToolType = z.infer<typeof ToolTypeSchema>;

export const ElementTypeSchema = z.enum([
  "rectangle",
  "diamond",
  "ellipse",
  "arrow",
  "line",
  "freedraw",
  "text",
]);
export type ElementType = z.infer<typeof ElementTypeSchema>;

export const RoughnessSchema = z.enum(["rough", "solid"]);
export type Roughness = z.infer<typeof RoughnessSchema>;

export const ArrowheadSchema = z.enum(["end", "both"]);
export type Arrowhead = z.infer<typeof ArrowheadSchema>;

export const StyleSchema = z.object({
  strokeColor: z.string(),
  fillColor: z.string(),
  strokeWidth: z.number().positive(),
  roughness: RoughnessSchema,
});
export type ElementStyle = z.infer<typeof StyleSchema>;

export const PointSchema = z.object({
  x: z.number(),
  y: z.number(),
});
export type Point = z.infer<typeof PointSchema>;

export const DiagramElementSchema = z.object({
  id: z.string(),
  type: ElementTypeSchema,
  x: z.number(),
  y: z.number(),
  width: z.number(),
  height: z.number(),
  angle: z.number().default(0),
  strokeColor: z.string(),
  fillColor: z.string(),
  strokeWidth: z.number(),
  roughness: RoughnessSchema,
  points: z.array(PointSchema).optional(),
  text: z.string().optional(),
  fontSize: z.number().optional(),
  seed: z.number(),
  arrowhead: ArrowheadSchema.optional(),
  startBinding: z
    .object({
      elementId: z.string(),
      anchor: z
        .enum(["center", "top", "right", "bottom", "left", "auto"])
        .default("auto"),
    })
    .optional()
    .nullable(),
  endBinding: z
    .object({
      elementId: z.string(),
      anchor: z
        .enum(["center", "top", "right", "bottom", "left", "auto"])
        .default("auto"),
    })
    .optional()
    .nullable(),
  /** Outermost → innermost. Empty = ungrouped. */
  groupIds: z.array(z.string()).default([]),
});
export type DiagramElement = z.infer<typeof DiagramElementSchema>;
export type AnchorKind = "center" | "top" | "right" | "bottom" | "left" | "auto";
export type ArrowBinding = { elementId: string; anchor: AnchorKind };

export const AppStateSchema = z.object({
  zoom: z.number().default(1),
  scrollX: z.number().default(0),
  scrollY: z.number().default(0),
  selectedIds: z.array(z.string()).default([]),
  currentTool: ToolTypeSchema.default("selection"),
  currentStyle: StyleSchema.default({
    strokeColor: "#1e1e1e",
    fillColor: "transparent",
    strokeWidth: 2,
    roughness: "rough",
  }),
  arrowhead: ArrowheadSchema.default("end"),
  canvasBackground: z.enum(["warm", "plain"]).default("warm"),
  textSize: z.enum(["small", "medium", "large"]).default("medium"),
  /** Exact px size for new text / fine-tune slider (clamped to small–large). */
  textFontSize: z.number().default(28),
});
export type AppState = z.infer<typeof AppStateSchema>;

export type CanvasBackground = AppState["canvasBackground"];
export type TextSize = AppState["textSize"];

export const TEXT_FONT_SIZES: Record<TextSize, number> = {
  small: 18,
  medium: 28,
  large: 42,
};

export const TEXT_FONT_SIZE_MIN = TEXT_FONT_SIZES.small;
export const TEXT_FONT_SIZE_MAX = TEXT_FONT_SIZES.large;

/** Multiplier of fontSize for multi-line text spacing. */
export const TEXT_LINE_HEIGHT = 1.05;

export function clampTextFontSize(fontSize: number): number {
  return Math.min(
    TEXT_FONT_SIZE_MAX,
    Math.max(TEXT_FONT_SIZE_MIN, Math.round(fontSize)),
  );
}

export function textSizeFromFontSize(fontSize: number | undefined): TextSize {
  if (!fontSize) return "medium";
  if (fontSize <= 22) return "small";
  if (fontSize >= 36) return "large";
  return "medium";
}

export const DiagramListItemSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type DiagramListItem = z.infer<typeof DiagramListItemSchema>;

export const DiagramSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  elements: z.array(DiagramElementSchema),
  appState: AppStateSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Diagram = z.infer<typeof DiagramSchema>;

export const CreateDiagramSchema = z.object({
  name: z.string().min(1).max(200).optional(),
});

export const UpdateDiagramSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  elements: z.array(DiagramElementSchema).optional(),
  appState: AppStateSchema.partial().optional(),
});

export const RenameDiagramSchema = z.object({
  name: z.string().min(1).max(200),
});

export const DEFAULT_APP_STATE: AppState = {
  zoom: 1,
  scrollX: 0,
  scrollY: 0,
  selectedIds: [],
  currentTool: "selection",
  currentStyle: {
    strokeColor: "#1e1e1e",
    fillColor: "transparent",
    strokeWidth: 2,
    roughness: "rough",
  },
  arrowhead: "end",
  canvasBackground: "warm",
  textSize: "medium",
  textFontSize: TEXT_FONT_SIZES.medium,
};

export const DEFAULT_STYLE: ElementStyle = DEFAULT_APP_STATE.currentStyle;
