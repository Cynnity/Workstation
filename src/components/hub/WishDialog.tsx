import { useState } from "react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Hub } from "@/hooks/useHub";
import { normalizeUrl } from "@/lib/hub";
import type { Wish } from "@/types/hub";
import { ACCENT_BUTTON } from "./parts";

export const WANT: Record<Wish["want"], string> = { 1: "Someday", 2: "Want it", 3: "Want it most" };

export function WishDialog({ hub, wish, onClose }: { hub: Hub; wish: Wish | null; onClose: () => void }) {
  const [title, setTitle] = useState(wish?.title ?? "");
  const [price, setPrice] = useState(wish?.price?.toString() ?? "");
  const [url, setUrl] = useState(wish?.url ?? "");
  const [want, setWant] = useState<Wish["want"]>(wish?.want ?? 2);
  const amount = price.trim() ? Number(price.replace(/[$\s]/g, "").replace(",", ".")) : undefined;
  const badPrice = amount !== undefined && !(amount >= 0 && Number.isFinite(amount));
  const address = normalizeUrl(url);
  const badUrl = url.trim() !== "" && !address;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || badPrice || badUrl) return;
    hub.saveWish(
      {
        title: title.trim(),
        want,
        ...(amount !== undefined && { price: amount }),
        ...(address && { url: address }),
        ...(wish?.gotOn && { gotOn: wish.gotOn }),
      },
      wish?.id,
    );
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{wish ? "Edit wish" : "Add a wish"}</DialogTitle>
          <DialogDescription className="text-ink-soft">With a price, you can save up for it in Budget.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div className="grid grid-cols-[1fr_7rem] gap-2">
            <div>
              <label htmlFor="wish-title" className={LABEL}>What</label>
              <input id="wish-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Headphones" maxLength={80} className={FIELD} />
            </div>
            <div>
              <label htmlFor="wish-price" className={LABEL}>Price $</label>
              <input id="wish-price" value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="120" aria-invalid={badPrice} className={FIELD} />
            </div>
          </div>
          <div>
            <label htmlFor="wish-url" className={LABEL}>Link (optional)</label>
            <input id="wish-url" value={url} onChange={(e) => setUrl(e.target.value)} inputMode="url" autoCapitalize="none" spellCheck={false} placeholder="Paste the shop page" aria-invalid={badUrl} className={FIELD} />
          </div>
          {(badPrice || badUrl) && (
            <p className="text-[12px] text-warn">{badPrice ? "The price should be a number." : "That doesn’t look like a web address."}</p>
          )}
          <div className="grid grid-cols-3 gap-1" role="group" aria-label="How much you want it">
            {([1, 2, 3] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-pressed={want === level}
                onClick={() => setWant(level)}
                className={`h-10 rounded-lg text-[12.5px] font-medium ${want === level ? "bg-[var(--ws-accent)] text-on-accent" : "bg-line/[0.05] text-ink-soft hover:text-ink"}`}
              >
                {WANT[level]}
              </button>
            ))}
          </div>
          <div className="flex justify-between gap-2">
            {wish ? (
              <Button type="button" variant="destructive" onClick={() => { hub.remove("wishes", wish.id); onClose(); }}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={!title.trim() || badPrice || badUrl} className={ACCENT_BUTTON}>
              {wish ? "Save" : "Add"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
