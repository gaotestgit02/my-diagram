import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import Canvas from "../canvas/Canvas";
import ArrowPanel from "../components/ArrowPanel";
import StylePanel from "../components/StylePanel";
import TextPanel from "../components/TextPanel";
import Toolbar from "../components/Toolbar";
import TopBar from "../components/TopBar";
import { useAutosave } from "../hooks/useAutosave";
import { useKeyboard } from "../hooks/useKeyboard";
import { store } from "../store/diagramStore";

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useKeyboard();
  useAutosave();

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const diagram = await api.getDiagram(id);
        if (cancelled) return;
        store.load(diagram);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load diagram");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      store.reset();
    };
  }, [id]);

  if (loading) {
    return (
      <div className="editor-loading">
        <p>Opening sketch…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="editor-loading">
        <p className="error-banner">{error}</p>
        <button type="button" className="primary-btn" onClick={() => navigate("/")}>
          Back to library
        </button>
      </div>
    );
  }

  return (
    <div className="editor">
      <TopBar />
      <div className="editor-body">
        <Toolbar />
        <div className="canvas-wrap">
          <Canvas />
        </div>
        <div className="right-panels">
          <StylePanel />
          <ArrowPanel />
          <TextPanel />
        </div>
      </div>
    </div>
  );
}
