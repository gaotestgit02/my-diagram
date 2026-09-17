import type { Diagram, DiagramListItem, AppState, DiagramElement } from "@diagram-io/shared";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listDiagrams: () => request<DiagramListItem[]>("/api/diagrams"),
  createDiagram: (name?: string) =>
    request<Diagram>("/api/diagrams", {
      method: "POST",
      body: JSON.stringify(name ? { name } : {}),
    }),
  getDiagram: (id: string) => request<Diagram>(`/api/diagrams/${id}`),
  saveDiagram: (
    id: string,
    data: { name?: string; elements?: DiagramElement[]; appState?: Partial<AppState> },
  ) =>
    request<Diagram>(`/api/diagrams/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  renameDiagram: (id: string, name: string) =>
    request<Diagram>(`/api/diagrams/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    }),
  deleteDiagram: (id: string) =>
    request<{ ok: boolean }>(`/api/diagrams/${id}`, { method: "DELETE" }),
};
