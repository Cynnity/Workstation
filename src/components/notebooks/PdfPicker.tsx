import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { problemWords } from "@/lib/pdfNotes";

/** Picks a PDF from this device. What goes wrong is said below the button. */
export function PdfPicker({ label, onPick }: { label: string; onPick: (file: File) => Promise<void> }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  async function pick(file: File) {
    setBusy(true);
    setProblem("");
    try {
      await onPick(file);
    } catch (error) {
      console.warn("[pdf]", error);
      setProblem(problemWords(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Button variant="outline" disabled={busy} onClick={() => input.current?.click()} className="self-start">
        <FileUp /> {busy ? "Opening…" : label}
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        aria-label={label}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // So the same file can be picked again
          e.target.value = "";
          if (file) void pick(file);
        }}
      />
      {problem && <p role="alert" className="max-w-sm text-left text-[12.5px] text-danger">{problem}</p>}
    </div>
  );
}
