"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { applyFormat, type Format } from "../brief";

const BUTTONS: { format: Format; label: string; className?: string; shortcut?: string }[] = [
  { format: "bold", label: "Bold", className: "font-bold", shortcut: "b" },
  { format: "italic", label: "Italic", className: "italic", shortcut: "i" },
  { format: "heading", label: "Heading" },
  { format: "bullets", label: "Bullets" },
  { format: "numbered", label: "Numbers" },
];

/** Replaces the text box's text the way typing would, so Ctrl+Z still undoes it. */
function format(textarea: HTMLTextAreaElement, kind: Format) {
  const next = applyFormat(textarea.value, textarea.selectionStart, textarea.selectionEnd, kind);
  textarea.focus();
  textarea.select();
  // execCommand is deprecated but still the only way to keep the undo history.
  if (!document.execCommand("insertText", false, next.value)) textarea.value = next.value;
  textarea.setSelectionRange(next.start, next.end);
}

/**
 * Buttons above the instructions box that type the brief's simple marks (**bold**,
 * *italic*, ## Heading, lists) around the selection. Ctrl/Cmd+B and +I work in the box.
 */
export function BriefToolbar({ textareaId }: { textareaId: string }) {
  useEffect(() => {
    const textarea = document.getElementById(textareaId) as HTMLTextAreaElement | null;
    if (!textarea) return;
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
      const button = BUTTONS.find((b) => b.shortcut === event.key.toLowerCase());
      if (!button) return;
      event.preventDefault();
      format(textarea!, button.format);
    }
    textarea.addEventListener("keydown", onKeyDown);
    return () => textarea.removeEventListener("keydown", onKeyDown);
  }, [textareaId]);

  return (
    <div
      role="toolbar"
      aria-label="Formatting"
      aria-controls={textareaId}
      className="flex flex-wrap gap-2"
    >
      {BUTTONS.map((b) => (
        <Button
          key={b.format}
          type="button"
          variant="outline"
          className={b.className}
          aria-keyshortcuts={b.shortcut && `Control+${b.shortcut.toUpperCase()}`}
          onClick={() => {
            const textarea = document.getElementById(textareaId) as HTMLTextAreaElement | null;
            if (textarea) format(textarea, b.format);
          }}
        >
          {b.label}
        </Button>
      ))}
    </div>
  );
}
