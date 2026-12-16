import { useEffect } from "react";
import type { ToolType } from "@diagram-io/shared";
import { store } from "../store/diagramStore";

const KEY_TOOL: Record<string, ToolType> = {
  v: "selection",
  r: "rectangle",
  d: "diamond",
  o: "ellipse",
  a: "arrow",
  l: "line",
  p: "freedraw",
  t: "text",
};

export function useKeyboard() {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();

      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) store.redo();
        else store.undo();
        return;
      }

      if (mod && key === "y") {
        e.preventDefault();
        store.redo();
        return;
      }

      if (mod && key === "d") {
        e.preventDefault();
        store.duplicateSelected();
        return;
      }

      if (mod && key === "c") {
        e.preventDefault();
        store.copySelected();
        return;
      }

      if (mod && key === "v") {
        e.preventDefault();
        store.pasteClipboard();
        return;
      }

      if (mod && key === "g") {
        e.preventDefault();
        if (e.shiftKey) store.ungroupSelected();
        else store.groupSelected();
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        store.deleteSelected();
        return;
      }

      if (!mod && KEY_TOOL[key]) {
        e.preventDefault();
        store.setTool(KEY_TOOL[key]);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
