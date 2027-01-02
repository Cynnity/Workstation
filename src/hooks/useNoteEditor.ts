import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor } from "@tiptap/react";
import { toNoteMarkdown } from "@/lib/legacyNotes";
import { noteExtensions } from "@/lib/noteMarkdown";
import { storage } from "@/lib/storage";
import { onFileChange } from "@/lib/sync/fileEvents";
import { mergeText } from "@/lib/sync/merge";

/** An editor for the note in `pages/<pageId>.md`. It saves by itself and takes in changes from other devices. */
export function useNoteEditor<T extends { id: string; pageId: string }>(
  item: T | null,
  onSave: (item: T, markdown: string, plainText: string) => Promise<void>,
) {
  const [savedState, setSavedState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  /** Latest unsaved edit, tied to the item it was typed into */
  const pendingRef = useRef<{
    item: T;
    markdown: string;
    plainText: string;
    timer: number;
  } | null>(null);
  const currentItemRef = useRef<T | null>(item);
  const onSaveRef = useRef(onSave);

  useEffect(() => {
    currentItemRef.current = item;
    onSaveRef.current = onSave;
  }, [item, onSave]);

  const discardPending = useCallback(() => {
    if (pendingRef.current) window.clearTimeout(pendingRef.current.timer);
    pendingRef.current = null;
  }, []);

  const flushPending = useCallback(() => {
    const pending = pendingRef.current;
    if (!pending) return;
    discardPending();
    const report = (state: "saved" | "error") => {
      // Ignore the result once another note is open or more typing is pending
      if (currentItemRef.current?.id === pending.item.id && !pendingRef.current) {
        setSavedState(state);
      }
    };
    onSaveRef
      .current(pending.item, pending.markdown, pending.plainText)
      .then(
        () => report("saved"),
        (err) => {
          console.warn("[notes] Save failed:", err);
          report("error");
        },
      );
  }, [discardPending]);

  // Closing the tab or switching apps must not drop the last few keystrokes
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushPending();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushPending);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushPending);
    };
  }, [flushPending]);

  const editor = useEditor({
    extensions: noteExtensions,
    editorProps: {
      attributes: {
        class: "ws-tiptap min-h-[260px] focus:outline-none",
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Note",
      },
    },
    onUpdate: ({ editor: ed }) => {
      const target = currentItemRef.current;
      if (!target) return;
      setSavedState("saving");
      discardPending();
      pendingRef.current = {
        item: target,
        markdown: ed.getMarkdown().trim(),
        plainText: ed.getText({ blockSeparator: " " }),
        timer: window.setTimeout(flushPending, 320),
      };
    },
  });

  // Load the linked Markdown page whenever the selected item changes
  const itemId = item?.id;
  const pageId = item?.pageId;
  useEffect(() => {
    if (!itemId || !pageId || !editor) return;
    let cancelled = false;
    setSavedState("idle");
    // Read-only until loaded, so typing can't overwrite a note we haven't read
    editor.setEditable(false, false);
    editor.commands.clearContent(false);

    const load = async () =>
      toNoteMarkdown((await storage.readMarkdown(pageId)) ?? "");
    load().then(
      (content) => {
        if (cancelled) return;
        editor.commands.setContent(content, {
          contentType: "markdown",
          emitUpdate: false,
        });
        editor.setEditable(true, false);
      },
      (err) => {
        console.warn(`[notes] Failed to load ${pageId}:`, err);
        if (!cancelled) setSavedState("error");
      },
    );

    return () => {
      cancelled = true;
      flushPending();
    };
  }, [itemId, pageId, editor, flushPending]);

  // The open note may also be edited on another device or in another window
  useEffect(() => {
    if (!pageId || !editor) return;
    return onFileChange(({ path, previous, next }) => {
      if (path !== `pages/${pageId}.md` || next === null) return;
      const unsaved = pendingRef.current?.markdown;
      const merged =
        unsaved === undefined ? next : mergeText(path, previous, unsaved, next);
      const cursor = editor.state.selection.anchor;
      editor.commands.setContent(merged, {
        contentType: "markdown",
        // Anything merged in still has to be saved
        emitUpdate: merged !== next,
      });
      if (merged === next) discardPending();
      if (editor.isFocused) {
        editor.commands.setTextSelection(
          Math.min(cursor, editor.state.doc.content.size),
        );
      }
    });
  }, [pageId, editor, discardPending]);

  /** The edit that isn't saved yet, for when the note is about to be deleted */
  const takePending = useCallback(() => {
    const pending = pendingRef.current;
    discardPending();
    return pending;
  }, [discardPending]);

  return { editor, savedState, takePending };
}
