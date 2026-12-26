import type { HubLink } from "@/types/hub";
import { LinkTile } from "./parts";

export function LinksWidget({
  links,
  limit,
  onOpen,
}: {
  links: HubLink[];
  limit: number;
  onOpen: () => void;
}) {
  if (links.length === 0) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="mt-auto pt-2.5 text-left text-[13px] text-ink-soft hover:text-ink"
      >
        Add your college sites and favorite links
      </button>
    );
  }
  return (
    <ul className="mt-auto grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-1 pt-2.5">
      {links.slice(0, limit).map((link) => (
        <li key={link.id}>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            title={link.title}
            className="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 transition-transform hover:bg-line/[0.05] active:scale-95"
          >
            <LinkTile title={link.title} />
            <span className="w-full truncate text-center text-[11px] text-ink-soft">
              {link.title}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
