import { useEffect, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { readProductCodes } from "@/lib/barcodeReader";
import { cleanIsbn } from "@/lib/bookLookup";

const PAUSE_MS = 120;
const WIDEST = 1280;
const WRONG_CODE = "That’s another barcode. Aim at the one that starts with 978.";

/** The camera, until it sees a book's barcode. Loaded only when it's opened. */
export function Scanner({ onFound, onCancel }: { onFound: (isbn: string) => void; onCancel: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const found = useRef(onFound);
  const [camera, setCamera] = useState<"starting" | "on" | "blocked" | "missing">("starting");
  const [hint, setHint] = useState("");
  const [reading, setReading] = useState(false);
  useEffect(() => {
    found.current = onFound;
  }, [onFound]);

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | undefined;
    const canvas = document.createElement("canvas");

    async function watch(view: HTMLVideoElement) {
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      while (!stopped) {
        if (view.videoWidth > 0) {
          const scale = Math.min(1, WIDEST / view.videoWidth);
          canvas.width = Math.round(view.videoWidth * scale);
          canvas.height = Math.round(view.videoHeight * scale);
          context.drawImage(view, 0, 0, canvas.width, canvas.height);
          const codes = await readProductCodes(context.getImageData(0, 0, canvas.width, canvas.height));
          if (stopped) return;
          const isbn = codes.map(cleanIsbn).find(Boolean);
          if (isbn) return found.current(isbn);
          // Japanese books have a second one right below
          if (codes.length > 0) setHint(WRONG_CODE);
        }
        await new Promise((done) => setTimeout(done, PAUSE_MS));
      }
    }

    async function start() {
      if (!navigator.mediaDevices?.getUserMedia) return setCamera("missing");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        });
      } catch (err) {
        if (!stopped) setCamera(err instanceof DOMException && err.name === "NotAllowedError" ? "blocked" : "missing");
        return;
      }
      const view = video.current;
      if (stopped || !view) return stream.getTracks().forEach((t) => t.stop());
      view.srcObject = stream;
      await view.play().catch(() => {});
      if (stopped) return;
      setCamera("on");
      await watch(view).catch(() => {
        if (!stopped) setHint("The scanner couldn’t load. Type the number under the barcode instead.");
      });
    }
    void start();
    return () => {
      stopped = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  async function readPhoto(photo: File) {
    setReading(true);
    setHint("");
    try {
      const codes = await readProductCodes(photo);
      const isbn = codes.map(cleanIsbn).find(Boolean);
      if (isbn) return onFound(isbn);
      setHint(codes.length > 0 ? WRONG_CODE : "No barcode found in that photo. Get closer, and keep it flat and bright.");
    } catch {
      setHint("The scanner couldn’t load. Type the number under the barcode instead.");
    } finally {
      setReading(false);
    }
  }

  const off = camera === "blocked" || camera === "missing";
  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-black">
        <video ref={video} muted playsInline aria-label="What the camera sees" className="h-full w-full object-cover" />
        {camera === "on" && (
          <span aria-hidden className="pointer-events-none absolute inset-x-[12%] top-1/2 h-[34%] -translate-y-1/2 rounded-lg border-2 border-white/80" />
        )}
        {camera !== "on" && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-[13px] leading-relaxed text-white">
            {camera === "starting" && "Starting the camera…"}
            {camera === "blocked" && "The camera isn’t allowed for this app. You can allow it in your device’s settings, or take a photo instead."}
            {camera === "missing" && "No camera to use here. Pick a photo of the barcode instead."}
          </p>
        )}
      </div>
      <p role="status" className="min-h-5 text-center text-[12.5px] text-ink-soft">
        {hint || (camera === "on" && "Hold the barcode inside the frame.")}
      </p>
      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-line/[0.12] px-3 text-[13px] font-medium text-ink focus-within:outline-2 focus-within:outline-[var(--ws-accent)] hover:bg-line/[0.05]">
          <Camera className="h-4 w-4" />
          {reading ? "Reading…" : off ? "Take or pick a photo" : "Use a photo"}
          <input
            type="file"
            accept="image/*"
            disabled={reading}
            className="sr-only"
            onChange={(e) => {
              const photo = e.target.files?.[0];
              e.target.value = "";
              if (photo) void readPhoto(photo);
            }}
          />
        </label>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Type it instead
        </Button>
      </div>
    </div>
  );
}
