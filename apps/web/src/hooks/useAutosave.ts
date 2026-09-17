import { useEffect, useRef } from "react";
import { api } from "../api/client";
import { store, useStore } from "../store/diagramStore";

const DEBOUNCE_MS = 500;

export function useAutosave() {
  const { diagramId, name, elements, appState, dirty } = useStore();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!diagramId || !dirty) return;

    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(async () => {
      store.setSaveStatus("saving");
      try {
        await api.saveDiagram(diagramId, { name, elements, appState });
        store.setSaveStatus("saved");
        try {
          localStorage.setItem(
            `diagram-io:draft:${diagramId}`,
            JSON.stringify({ name, elements, appState, savedAt: Date.now() }),
          );
        } catch {
          /* ignore quota */
        }
      } catch {
        store.setSaveStatus("error");
      }
    }, DEBOUNCE_MS);

    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [diagramId, name, elements, appState, dirty]);
}
