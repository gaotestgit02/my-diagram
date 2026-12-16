import type { DiagramElement } from "@diagram-io/shared";
import { uid } from "./geometry";

export function getGroupIds(el: DiagramElement): string[] {
  return el.groupIds ?? [];
}

/** Expand ids so every group sibling of a selected element is included. */
export function expandSelectionToGroups(
  elements: DiagramElement[],
  ids: string[],
): string[] {
  if (ids.length === 0) return ids;
  const selected = new Set(ids);
  const groupIds = new Set<string>();

  for (const el of elements) {
    if (!selected.has(el.id)) continue;
    const gids = getGroupIds(el);
    // Outermost group drives whole-group selection
    if (gids.length > 0) groupIds.add(gids[0]!);
  }

  if (groupIds.size === 0) return ids;

  for (const el of elements) {
    const gids = getGroupIds(el);
    if (gids.some((g) => groupIds.has(g))) selected.add(el.id);
  }
  return Array.from(selected);
}

export function selectionIsGrouped(
  elements: DiagramElement[],
  selectedIds: string[],
): boolean {
  if (selectedIds.length < 2) return false;
  const selected = new Set(selectedIds);
  return elements.some((el) => selected.has(el.id) && getGroupIds(el).length > 0);
}

export function canGroupSelection(selectedIds: string[]): boolean {
  return selectedIds.length >= 2;
}

export function groupElements(
  elements: DiagramElement[],
  selectedIds: string[],
): DiagramElement[] | null {
  if (selectedIds.length < 2) return null;
  const selected = new Set(selectedIds);
  const groupId = uid();
  return elements.map((el) => {
    if (!selected.has(el.id)) return el;
    return { ...el, groupIds: [groupId, ...getGroupIds(el)] };
  });
}

/** Remove the most nested group shared by the selection. */
export function ungroupElements(
  elements: DiagramElement[],
  selectedIds: string[],
): DiagramElement[] | null {
  if (selectedIds.length === 0) return null;
  const selected = new Set(selectedIds);
  const selectedEls = elements.filter((el) => selected.has(el.id));
  if (selectedEls.length === 0) return null;

  // Prefer the outermost group id shared by every selected element
  let shared: string | null = null;
  const first = getGroupIds(selectedEls[0]!);
  for (let i = 0; i < first.length; i++) {
    const gid = first[i]!;
    if (selectedEls.every((el) => getGroupIds(el).includes(gid))) {
      shared = gid;
      break;
    }
  }

  // Fallback: outermost group on any selected element
  if (!shared) {
    for (const el of selectedEls) {
      const gids = getGroupIds(el);
      if (gids.length > 0) {
        shared = gids[0]!;
        break;
      }
    }
  }

  if (!shared) return null;

  const removeId = shared;
  return elements.map((el) => {
    if (!selected.has(el.id)) return el;
    const next = getGroupIds(el).filter((g) => g !== removeId);
    return { ...el, groupIds: next };
  });
}

/** Remap group ids so duplicated/pasted sets stay grouped without joining originals. */
export function remapGroupIds(elements: DiagramElement[]): DiagramElement[] {
  const map = new Map<string, string>();
  return elements.map((el) => {
    const gids = getGroupIds(el);
    if (gids.length === 0) return { ...el, groupIds: [] };
    return {
      ...el,
      groupIds: gids.map((g) => {
        let next = map.get(g);
        if (!next) {
          next = uid();
          map.set(g, next);
        }
        return next;
      }),
    };
  });
}
