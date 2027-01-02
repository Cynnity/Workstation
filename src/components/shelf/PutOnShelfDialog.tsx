import { useState } from "react";
import { ToggleChip } from "@/components/flashcards/parts";
import type { Shelf } from "@/hooks/useShelf";
import { splitTitle } from "@/lib/bookLookup";
import { merchFromShopping, paidFor } from "@/lib/shelf";
import type { Price } from "@/types/shelf";
import type { ShoppingItem } from "@/types/shopping";
import type { TripExpense } from "@/types/trip";
import { AddMangaDialog } from "./AddMangaDialog";
import { MerchDialog } from "./MerchDialog";

const LOOKS_LIKE_MANGA = /\b(?:manga|vol\.?|volume)\b|漫画|巻/i;

/** Takes something bought on the trip over to the shelf. The expense stays as it is. */
export function PutOnShelfDialog({
  item,
  expense,
  photo,
  shelf,
  japanese,
  onClose,
}: {
  item: ShoppingItem;
  expense: TripExpense;
  photo?: string;
  shelf: Shelf;
  /** Bought in Japan, so most likely in Japanese */
  japanese: boolean;
  onClose: () => void;
}) {
  const [manga, setManga] = useState(() => LOOKS_LIKE_MANGA.test(item.name));
  const top = (
    <div role="group" aria-label="What it is" className="flex gap-1.5">
      <ToggleChip pressed={!manga} onClick={() => setManga(false)}>
        Merch
      </ToggleChip>
      <ToggleChip pressed={manga} onClick={() => setManga(true)}>
        Manga
      </ToggleChip>
    </div>
  );
  if (!manga) {
    return <MerchDialog item={merchFromShopping(item, expense)} isNew photo={photo} shelf={shelf} top={top} onClose={onClose} />;
  }
  const { title, volume } = splitTitle(item.name.replace(/\bmanga\b/i, ""));
  const [total, currency] = paidFor(expense);
  const each: Price = [Math.round((total / item.quantity) * 100) / 100, currency];
  return (
    <AddMangaDialog
      shelf={shelf}
      top={top}
      start={{
        title,
        volumes: volume === undefined ? "" : String(volume),
        language: japanese ? "ja" : "en",
        paid: each,
        boughtOn: expense.date,
        notes: item.notes,
        shoppingId: item.id,
      }}
      onClose={onClose}
    />
  );
}
