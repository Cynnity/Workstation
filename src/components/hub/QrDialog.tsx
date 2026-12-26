import { useMemo } from "react";
import { encode } from "uqr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Always black on white, because cameras struggle with anything else. */
function QrCode({ text, label }: { text: string; label: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { ecc: "L", border: 4 });
    const path = data
      .flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : "")))
      .join("");
    return { size, path };
  }, [text]);
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="mx-auto block w-full max-w-80 rounded-xl"
    >
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

export function QrDialog({
  title,
  hint,
  text,
  onClose,
}: {
  title: string;
  hint: string;
  text: string;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="pr-6 text-lg break-words">{title}</DialogTitle>
          <DialogDescription className="text-ink-soft">{hint}</DialogDescription>
        </DialogHeader>
        <QrCode text={text} label={`QR code for ${title}`} />
      </DialogContent>
    </Dialog>
  );
}
