CREATE EXTENSION IF NOT EXISTS pgcrypto;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "diagrams" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text DEFAULT 'Untitled' NOT NULL,
  "elements" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "app_state" jsonb DEFAULT '{"zoom":1,"scrollX":0,"scrollY":0,"selectedIds":[],"currentTool":"selection","currentStyle":{"strokeColor":"#1e1e1e","fillColor":"transparent","strokeWidth":2,"roughness":"rough"}}'::jsonb NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
