import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
} from "drizzle-orm/pg-core";
import { DEFAULT_APP_STATE, type AppState, type DiagramElement } from "@diagram-io/shared";

export const diagrams = pgTable("diagrams", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().default("Untitled"),
  elements: jsonb("elements").$type<DiagramElement[]>().notNull().default([]),
  appState: jsonb("app_state").$type<AppState>().notNull().default(DEFAULT_APP_STATE),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type DiagramRow = typeof diagrams.$inferSelect;
