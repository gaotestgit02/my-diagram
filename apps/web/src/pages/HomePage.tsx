import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { DiagramListItem } from "@diagram-io/shared";
import { api } from "../api/client";

function formatDate(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function HomePage() {
  const navigate = useNavigate();
  const [items, setItems] = useState<DiagramListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api.listDiagrams());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load diagrams");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function createNew() {
    setBusy(true);
    try {
      const diagram = await api.createDiagram();
      navigate(`/d/${diagram.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create");
      setBusy(false);
    }
  }

  async function rename(item: DiagramListItem) {
    const name = window.prompt("Rename sketch", item.name);
    if (!name || name === item.name) return;
    try {
      await api.renameDiagram(item.id, name.trim());
      await refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Rename failed");
    }
  }

  async function remove(item: DiagramListItem) {
    if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
    try {
      await api.deleteDiagram(item.id);
      await refresh();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="home">
      <div className="home-glow" aria-hidden />
      <header className="home-header">
        <div>
          <p className="eyebrow">sketch library</p>
          <h1 className="home-brand">diagram-io</h1>
          <p className="home-sub">Unlimited hand-drawn boards, saved to Postgres.</p>
        </div>
        <button type="button" className="primary-btn large" onClick={createNew} disabled={busy}>
          {busy ? "Creating…" : "New sketch"}
        </button>
      </header>

      <main className="home-main">
        {loading && <p className="muted">Loading sketches…</p>}
        {error && <p className="error-banner">{error}</p>}
        {!loading && !error && items.length === 0 && (
          <div className="empty-library">
            <p>No sketches yet.</p>
            <button type="button" className="primary-btn" onClick={createNew}>
              Create your first board
            </button>
          </div>
        )}
        <ul className="diagram-list">
          {items.map((item) => (
            <li key={item.id} className="diagram-row">
              <button
                type="button"
                className="diagram-open"
                onClick={() => navigate(`/d/${item.id}`)}
              >
                <span className="diagram-name">{item.name}</span>
                <span className="diagram-meta">Updated {formatDate(item.updatedAt)}</span>
              </button>
              <div className="diagram-actions">
                <button type="button" className="ghost-btn" onClick={() => rename(item)}>
                  Rename
                </button>
                <button type="button" className="ghost-btn danger" onClick={() => remove(item)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
