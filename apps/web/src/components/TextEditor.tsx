import { useEffect, useLayoutEffect, useRef } from "react";
import type { DiagramElement } from "@diagram-io/shared";
import { TEXT_FONT_SIZES, TEXT_LINE_HEIGHT } from "@diagram-io/shared";
import { measureText } from "../canvas/renderer";

type Props = {
  element: DiagramElement;
  zoom: number;
  scrollX: number;
  scrollY: number;
  onChange: (text: string, width: number, height: number) => void;
  onCommit: () => void;
  onCancel: () => void;
};

export default function TextEditor({
  element,
  zoom,
  scrollX,
  scrollY,
  onChange,
  onCommit,
  onCancel,
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const allowBlurRef = useRef(false);
  const fontSize = element.fontSize ?? TEXT_FONT_SIZES.medium;
  const text = element.text ?? "";

  useLayoutEffect(() => {
    allowBlurRef.current = false;
    const focusTimer = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      el.focus({ preventScroll: true });
      // Place caret at end instead of selecting all — friendlier for new text
      const len = el.value.length;
      el.setSelectionRange(len, len);
    }, 0);

    // Ignore blur from the same click that opened the editor
    const armTimer = window.setTimeout(() => {
      allowBlurRef.current = true;
    }, 120);

    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(armTimer);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(el.scrollHeight, fontSize * TEXT_LINE_HEIGHT * zoom)}px`;
    el.style.width = `${Math.max(measureText(text, fontSize).width * zoom, 40 * zoom)}px`;
  }, [text, zoom, fontSize]);

  const left = scrollX + element.x * zoom;
  const top = scrollY + element.y * zoom;

  return (
    <textarea
      ref={ref}
      className="text-editor"
      value={text}
      spellCheck={false}
      rows={1}
      style={{
        left,
        top,
        fontSize: fontSize * zoom,
        color: element.strokeColor,
        lineHeight: TEXT_LINE_HEIGHT,
        minWidth: 40 * zoom,
        minHeight: fontSize * TEXT_LINE_HEIGHT * zoom,
      }}
      onChange={(e) => {
        const next = e.target.value;
        const size = measureText(next, fontSize);
        onChange(next, size.width, size.height);
      }}
      onBlur={() => {
        if (!allowBlurRef.current) {
          // Re-focus if blur happened from the opening click
          requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));
          return;
        }
        onCommit();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") {
          e.preventDefault();
          allowBlurRef.current = true;
          onCancel();
        }
      }}
      onPointerDown={(e) => e.stopPropagation()}
    />
  );
}
