import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Bell, X } from "lucide-react";
import { makeId } from "@/lib/id";

const UNDO_MS = 8_000;

interface ToastOptions {
  message: string;
  detail?: string;
  action?: { label: string; run: () => void };
  /** Stays until dismissed when omitted */
  durationMs?: number;
  /** A new toast replaces the one with the same key */
  key?: string;
}

type Toast = ToastOptions & { id: string };

interface ToastApi {
  show: (toast: ToastOptions) => void;
  /** Takes away the toast with this key */
  hide: (key: string) => void;
  undo: (what: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) throw new Error("useToast needs a ToastProvider");
  return api;
}

/** Announces a delete and offers to reverse it for a few seconds. */
export function useUndo(): ToastApi["undo"] {
  return useToast().undo;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timersRef = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    window.clearTimeout(timersRef.current.get(id));
    timersRef.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const startTimer = useCallback(
    (toast: Toast) => {
      if (!toast.durationMs) return;
      window.clearTimeout(timersRef.current.get(toast.id));
      timersRef.current.set(
        toast.id,
        window.setTimeout(() => dismiss(toast.id), toast.durationMs),
      );
    },
    [dismiss],
  );

  const show = useCallback(
    (options: ToastOptions) => {
      const toast = { ...options, id: makeId("toast") };
      setToasts((prev) => [
        ...prev.filter((t) => !toast.key || t.key !== toast.key),
        toast,
      ]);
      startTimer(toast);
    },
    [startTimer],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      hide: (key) => setToasts((prev) => prev.filter((t) => t.key !== key)),
      undo: (what, onUndo) =>
        show({
          key: "undo",
          message: `Deleted “${what || "Untitled"}”`,
          action: { label: "Undo", run: onUndo },
          durationMs: UNDO_MS,
        }),
    }),
    [show],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--toast-rise,4.5rem)+var(--home-line))] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-[var(--toast-rise,1.25rem)]"
        >
          <AnimatePresence>
            {toasts.map((toast) => (
              <motion.div
                key={toast.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 8 }}
                transition={{ duration: 0.18 }}
                // Reading or reaching for the button shouldn't race the clock
                onPointerEnter={() =>
                  window.clearTimeout(timersRef.current.get(toast.id))
                }
                onPointerLeave={() => startTimer(toast)}
                onFocus={() =>
                  window.clearTimeout(timersRef.current.get(toast.id))
                }
                onBlur={() => startTimer(toast)}
                className="pointer-events-auto flex w-full max-w-sm items-center gap-2.5 rounded-xl border border-line/[0.14] bg-raised py-2 pr-2 pl-3.5 text-[12px] text-ink shadow-[0_12px_36px_rgb(0_0_0/calc(0.55*var(--shadow-k)))]"
              >
                {!toast.durationMs && (
                  <Bell
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: "var(--ws-accent)" }}
                  />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{toast.message}</div>
                  {toast.detail && (
                    <div className="truncate text-[11px] text-ink-soft">
                      {toast.detail}
                    </div>
                  )}
                </div>
                {toast.action && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.action?.run();
                      dismiss(toast.id);
                    }}
                    className="h-8 shrink-0 rounded-lg px-2.5 font-semibold hover:bg-line/[0.08]"
                    style={{ color: "var(--ws-accent)" }}
                  >
                    {toast.action.label}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss"
                  className="flex h-8 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-line/[0.08] hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
