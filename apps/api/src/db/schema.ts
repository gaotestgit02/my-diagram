import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import type { AppState, DiagramElement } from "@diagram-io/shared";

export const diagrams = pgTable("diagrams", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().default("Untitled"),
  elements: jsonb("elements").$type<DiagramElement[]>().notNull().default([]),
  appState: jsonb("app_state").$type<AppState>().notNull().default({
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
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DiagramRow = typeof diagrams.$inferSelect;
