import { useSyncExternalStore } from "react";
import type {
  AppState,
  Arrowhead,
  DiagramElement,
  ElementStyle,
  ToolType,
} from "@diagram-io/shared";
import { DEFAULT_APP_STATE, DEFAULT_STYLE, TEXT_FONT_SIZES, clampTextFontSize, textSizeFromFontSize } from "@diagram-io/shared";
import { addBendPoint, ensureCurveMidpoint, straightenArrow } from "../canvas/arrowUtils";
import { clearBindingsToDeleted } from "../canvas/bindings";
import { duplicateElement, uid } from "../canvas/geometry";
import {
  canGroupSelection,
  groupElements,
  remapGroupIds,
  selectionIsGrouped,
  ungroupElements,
} from "../canvas/groups";
import { measureText } from "../canvas/renderer";

type SaveStatus = "idle" | "saving" | "saved" | "error";

type StoreState = {
  diagramId: string | null;
  name: string;
  elements: DiagramElement[];
  appState: AppState;
  past: DiagramElement[][];
  future: DiagramElement[][];
  saveStatus: SaveStatus;
  dirty: boolean;
};

type Listener = () => void;

const MAX_HISTORY = 50;
const PASTE_OFFSET = 16;

let clipboard: DiagramElement[] = [];
let fontSizeGestureBaseline: DiagramElement[] | null = null;

let state: StoreState = {
  diagramId: null,
  name: "Untitled",
  elements: [],
  appState: { ...DEFAULT_APP_STATE, currentStyle: { ...DEFAULT_STYLE } },
  past: [],
  future: [],
  saveStatus: "idle",
  dirty: false,
};

const listeners = new Set<Listener>();

function emit() {
  for (const l of listeners) l();
}

function setState(partial: Partial<StoreState>) {
  state = { ...state, ...partial };
  emit();
}

function pushHistory(elements: DiagramElement[]) {
  const past = [...state.past, state.elements.map((e) => ({ ...e, points: e.points?.map((p) => ({ ...p })) }))];
  if (past.length > MAX_HISTORY) past.shift();
  setState({ past, future: [], elements, dirty: true, saveStatus: "idle" });
}

export const store = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot(): StoreState {
    return state;
  },
  load(diagram: {
    id: string;
    name: string;
    elements: DiagramElement[];
    appState: Partial<AppState>;
  }) {
    setState({
      diagramId: diagram.id,
      name: diagram.name,
      elements: diagram.elements,
      appState: {
        ...DEFAULT_APP_STATE,
        ...diagram.appState,
        currentStyle: {
          ...DEFAULT_STYLE,
          ...(diagram.appState.currentStyle ?? {}),
        },
        selectedIds: [],
      },
      past: [],
      future: [],
      dirty: false,
      saveStatus: "saved",
    });
  },
  reset() {
    setState({
      diagramId: null,
      name: "Untitled",
      elements: [],
      appState: { ...DEFAULT_APP_STATE, currentStyle: { ...DEFAULT_STYLE } },
      past: [],
      future: [],
      dirty: false,
      saveStatus: "idle",
    });
  },
  setName(name: string) {
    setState({ name, dirty: true, saveStatus: "idle" });
  },
  setTool(tool: ToolType) {
    setState({
      appState: {
        ...state.appState,
        currentTool: tool,
        selectedIds: tool === "selection" ? state.appState.selectedIds : [],
      },
    });
  },
  setStyle(partial: Partial<ElementStyle>) {
    const currentStyle = { ...state.appState.currentStyle, ...partial };
    const selected = new Set(state.appState.selectedIds);
    if (selected.size > 0) {
      const elements = state.elements.map((el) => {
        if (!selected.has(el.id)) return el;
        // Arrows stay solid — ignore roughness changes
        if (el.type === "arrow") {
          const { roughness: _r, ...rest } = partial;
          return { ...el, ...rest, roughness: "solid" as const };
        }
        return { ...el, ...partial };
      });
      pushHistory(elements);
      setState({
        appState: { ...state.appState, currentStyle },
      });
    } else {
      setState({ appState: { ...state.appState, currentStyle } });
    }
  },
  setArrowhead(arrowhead: Arrowhead) {
    const selected = new Set(state.appState.selectedIds);
    const hasArrow = state.elements.some((el) => selected.has(el.id) && el.type === "arrow");
    if (hasArrow) {
      const elements = state.elements.map((el) =>
        selected.has(el.id) && el.type === "arrow" ? { ...el, arrowhead } : el,
      );
      pushHistory(elements);
      setState({ appState: { ...state.appState, arrowhead } });
    } else {
      setState({ appState: { ...state.appState, arrowhead } });
    }
  },
  setCanvasBackground(canvasBackground: AppState["canvasBackground"]) {
    setState({
      appState: { ...state.appState, canvasBackground },
      dirty: true,
      saveStatus: "idle",
    });
  },
  setTextSize(textSize: AppState["textSize"]) {
    store.setTextFontSize(TEXT_FONT_SIZES[textSize], true);
  },
  beginTextFontSizeGesture() {
    fontSizeGestureBaseline = state.elements.map((e) => ({
      ...e,
      points: e.points?.map((p) => ({ ...p })),
    }));
  },
  setTextFontSize(fontSize: number, commit = true) {
    const nextSize = clampTextFontSize(fontSize);
    const textSize = textSizeFromFontSize(nextSize);
    const selected = new Set(state.appState.selectedIds);
    const hasText = state.elements.some((el) => selected.has(el.id) && el.type === "text");
    const appState = {
      ...state.appState,
      textSize,
      textFontSize: nextSize,
    };

    if (!hasText) {
      setState({ appState });
      fontSizeGestureBaseline = null;
      return;
    }

    const elements = state.elements.map((el) => {
      if (!selected.has(el.id) || el.type !== "text") return el;
      const size = measureText(el.text ?? "", nextSize);
      return { ...el, fontSize: nextSize, width: size.width, height: size.height };
    });

    if (commit) {
      const baseline = fontSizeGestureBaseline;
      fontSizeGestureBaseline = null;
      if (baseline) {
        store.commitElements(elements, baseline);
        setState({ appState, dirty: true, saveStatus: "idle" });
      } else {
        pushHistory(elements);
        setState({ appState, dirty: true, saveStatus: "idle" });
      }
    } else {
      setState({
        elements,
        appState,
        dirty: true,
        saveStatus: "idle",
      });
    }
  },
  makeSelectedArrowsCurved() {
    const selected = new Set(state.appState.selectedIds);
    const elements = state.elements.map((el) =>
      selected.has(el.id) && el.type === "arrow" ? ensureCurveMidpoint(el) : el,
    );
    pushHistory(elements);
  },
  makeSelectedArrowsStraight() {
    const selected = new Set(state.appState.selectedIds);
    const elements = state.elements.map((el) =>
      selected.has(el.id) && el.type === "arrow" ? straightenArrow(el) : el,
    );
    pushHistory(elements);
  },
  addBendToSelectedArrows() {
    const selected = new Set(state.appState.selectedIds);
    const elements = state.elements.map((el) =>
      selected.has(el.id) && el.type === "arrow" ? addBendPoint(ensureCurveMidpoint(el)) : el,
    );
    pushHistory(elements);
  },
  setSelection(ids: string[]) {
    setState({ appState: { ...state.appState, selectedIds: ids } });
  },
  setCamera(scrollX: number, scrollY: number, zoom?: number) {
    setState({
      appState: {
        ...state.appState,
        scrollX,
        scrollY,
        zoom: zoom ?? state.appState.zoom,
      },
      dirty: true,
    });
  },
  setElements(elements: DiagramElement[], recordHistory = true) {
    if (recordHistory) pushHistory(elements);
    else setState({ elements, dirty: true, saveStatus: "idle" });
  },
  updateElementsLive(elements: DiagramElement[]) {
    setState({ elements, dirty: true, saveStatus: "idle" });
  },
  commitElements(elements: DiagramElement[], baseline?: DiagramElement[]) {
    const snapshot = (baseline ?? state.elements).map((e) => ({
      ...e,
      points: e.points?.map((p) => ({ ...p })),
    }));
    const past = [...state.past, snapshot];
    if (past.length > MAX_HISTORY) past.shift();
    setState({
      past,
      future: [],
      elements,
      dirty: true,
      saveStatus: "idle",
    });
  },
  deleteSelected() {
    const ids = new Set(state.appState.selectedIds);
    if (ids.size === 0) return;
    const remaining = clearBindingsToDeleted(
      state.elements.filter((e) => !ids.has(e.id)),
      ids,
    );
    pushHistory(remaining);
    setState({ appState: { ...state.appState, selectedIds: [] } });
  },
  duplicateSelected() {
    const ids = new Set(state.appState.selectedIds);
    if (ids.size === 0) return;
    const copies = remapGroupIds(
      state.elements.filter((e) => ids.has(e.id)).map((e) => duplicateElement(e)),
    );
    pushHistory([...state.elements, ...copies]);
    setState({
      appState: { ...state.appState, selectedIds: copies.map((c) => c.id) },
    });
  },
  copySelected() {
    const ids = new Set(state.appState.selectedIds);
    if (ids.size === 0) return false;
    clipboard = state.elements
      .filter((e) => ids.has(e.id))
      .map((e) => ({
        ...e,
        points: e.points?.map((p) => ({ ...p })),
        groupIds: e.groupIds ? [...e.groupIds] : [],
      }));
    return true;
  },
  pasteClipboard() {
    if (clipboard.length === 0) return false;
    const copies = remapGroupIds(clipboard.map((e) => duplicateElement(e, PASTE_OFFSET)));
    // Keep pasting further offset each time from last paste batch
    clipboard = copies.map((e) => ({
      ...e,
      points: e.points?.map((p) => ({ ...p })),
      groupIds: e.groupIds ? [...e.groupIds] : [],
    }));
    pushHistory([...state.elements, ...copies]);
    setState({
      appState: {
        ...state.appState,
        currentTool: "selection",
        selectedIds: copies.map((c) => c.id),
      },
    });
    return true;
  },
  groupSelected() {
    if (!canGroupSelection(state.appState.selectedIds)) return false;
    const next = groupElements(state.elements, state.appState.selectedIds);
    if (!next) return false;
    pushHistory(next);
    return true;
  },
  ungroupSelected() {
    if (!selectionIsGrouped(state.elements, state.appState.selectedIds)) return false;
    const next = ungroupElements(state.elements, state.appState.selectedIds);
    if (!next) return false;
    pushHistory(next);
    return true;
  },
  canGroupSelected() {
    return canGroupSelection(state.appState.selectedIds);
  },
  canUngroupSelected() {
    return selectionIsGrouped(state.elements, state.appState.selectedIds);
  },
  undo() {
    if (state.past.length === 0) return;
    const previous = state.past[state.past.length - 1];
    const past = state.past.slice(0, -1);
    setState({
      past,
      future: [state.elements, ...state.future],
      elements: previous,
      dirty: true,
      saveStatus: "idle",
      appState: { ...state.appState, selectedIds: [] },
    });
  },
  redo() {
    if (state.future.length === 0) return;
    const [next, ...future] = state.future;
    setState({
      past: [...state.past, state.elements],
      future,
      elements: next,
      dirty: true,
      saveStatus: "idle",
      appState: { ...state.appState, selectedIds: [] },
    });
  },
  setSaveStatus(saveStatus: SaveStatus) {
    setState({ saveStatus, dirty: saveStatus === "saved" ? false : state.dirty });
  },
  replaceFromImport(elements: DiagramElement[], appState?: Partial<AppState>) {
    pushHistory(elements);
    if (appState) {
      setState({
        appState: {
          ...state.appState,
          ...appState,
          currentStyle: {
            ...state.appState.currentStyle,
            ...(appState.currentStyle ?? {}),
          },
        },
      });
    }
  },
  newElementId: uid,
};

export function useStore(): StoreState {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}
