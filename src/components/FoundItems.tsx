import {
  BookOpen,
  Brain,
  CalendarCheck,
  Gamepad2,
  Gift,
  GraduationCap,
  Layers,
  Library,
  Link2,
  MapPin,
  NotebookPen,
  ReceiptText,
  Repeat,
  ShoppingBag,
  Ticket,
  Tv,
} from "lucide-react";
import { CommandGroup, CommandItem } from "@/components/ui/command";
import type { Found, FoundKind } from "@/lib/searchAll";

const PREFIX = "found";
const ICONS: Record<FoundKind, typeof Tv> = {
  task: CalendarCheck,
  journal: BookOpen,
  card: Layers,
  expense: ReceiptText,
  stop: MapPin,
  booking: Ticket,
  show: Tv,
  habit: Repeat,
  link: Link2,
  class: GraduationCap,
  wish: Gift,
  game: Gamepad2,
  buy: ShoppingBag,
  manga: Library,
  merch: Library,
  flashcards: Brain,
  flashcard: Brain,
  page: NotebookPen,
};

/** Already matched by the search itself, so the menu shouldn't filter them. */
export const scoreFound = (value: string) => (value.startsWith(PREFIX) ? 1 : null);

export function FoundItems({
  found,
  onOpen,
}: {
  found: Found[];
  onOpen: (item: Found) => void;
}) {
  if (found.length === 0) return null;
  return (
    <CommandGroup heading="In your workspace">
      {found.map((item) => {
        const Icon = ICONS[item.kind];
        return (
          <CommandItem
            key={`${item.kind}-${item.id}`}
            value={`${PREFIX}-${item.kind}-${item.id}`}
            onSelect={() => onOpen(item)}
          >
            <Icon className="h-4 w-4 text-[var(--ws-accent)]" />
            <span className="min-w-0 flex-1 truncate">{item.title || "Untitled"}</span>
            <span className="max-w-[45%] shrink-0 truncate text-[12px] text-ink-muted">
              {item.detail}
            </span>
          </CommandItem>
        );
      })}
    </CommandGroup>
  );
}
