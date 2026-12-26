import { ExternalLink, Trash2 } from "lucide-react";
import { CardForm } from "@/components/cards/CardForm";
import { CardImage } from "@/components/cards/CardImage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CardCollection } from "@/hooks/useCardCollection";
import { formatCurrency } from "@/lib/budget";
import { finishLabel, priceKey } from "@/lib/cards";
import type { CardItem } from "@/types/cards";

interface CardDialogProps {
  item: CardItem | null;
  collection: CardCollection;
  onClose: () => void;
}

function listingUrl(item: CardItem): string {
  if (item.game === "riftbound") {
    return `https://www.tcgplayer.com/product/${item.cardId}`;
  }
  const query = encodeURIComponent(`${item.name} ${item.setName}`);
  return `https://www.tcgplayer.com/search/${item.game}/product?q=${query}`;
}

export function CardDialog({ item, collection, onClose }: CardDialogProps) {
  const entry = item ? collection.book[priceKey(item)] : undefined;
  const usd = entry?.usd ?? {};

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      {item && (
        <DialogContent
          className="border-line/[0.1] bg-sidebar text-ink sm:max-w-2xl"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogHeader className="pr-8">
            <DialogTitle>{item.name}</DialogTitle>
            <DialogDescription className="text-ink-soft">
              {[item.setName, item.number && `#${item.number}`, item.rarity]
                .filter(Boolean)
                .join(" · ")}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-[240px_minmax(0,1fr)]">
            <div className="grid content-start gap-3">
              <div className="mx-auto w-44 sm:w-full">
                <CardImage card={item} large />
              </div>
              <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-[12px]">
                {Object.entries(usd).map(([finish, price]) => (
                  <div key={finish} className="contents">
                    <dt className="text-ink-soft">{finishLabel(finish)}</dt>
                    <dd className="tabular-nums text-ink">{formatCurrency(price, true)}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[11px] leading-relaxed text-ink-soft">
                {!entry
                  ? "No price yet."
                  : Object.keys(usd).length === 0
                    ? "Nobody publishes a market price for this card right now."
                    : `Checked ${new Date(entry.at).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}.${entry.approx ? " Converted from the European price." : ""}`}
              </p>
              <a
                href={listingUrl(item)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--ws-accent)] hover:underline"
              >
                See it on TCGplayer <ExternalLink aria-hidden className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="min-w-0">
              <CardForm
                key={item.id}
                initial={item}
                finishes={Object.keys(usd)}
                usd={usd}
                submitLabel={() => "Save"}
                cancelLabel="Cancel"
                onCancel={onClose}
                onSubmit={(details) => {
                  collection.updateCard(item.id, details);
                  onClose();
                }}
              />
              <Button
                type="button"
                variant="ghost"
                className="mt-2 gap-1.5 text-danger hover:text-danger"
                onClick={() => {
                  collection.removeCard(item.id);
                  onClose();
                }}
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
