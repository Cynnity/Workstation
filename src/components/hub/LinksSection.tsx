import { useState } from "react";
import { ArrowLeft, ArrowRight, Link2, Pencil, Plus, Search } from "lucide-react";
import { motion } from "motion/react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import type { Hub } from "@/hooks/useHub";
import { plain } from "@/lib/cards";
import { groupLinks, hostOf } from "@/lib/hub";
import type { HubLink } from "@/types/hub";
import { LinkDialog } from "./LinkDialog";
import { ACCENT_BUTTON, ICON_BUTTON, LinkTile, Panel, QUIET_BUTTON } from "./parts";

const CARD =
  "flex min-h-14 w-full min-w-0 items-center gap-3 rounded-xl border border-line/[0.08] bg-line/[0.025] p-2 text-left transition-[border-color,background-color,scale] hover:border-line/[0.2] hover:bg-line/[0.05] active:scale-[0.98]";

function LinkLabel({ link }: { link: HubLink }) {
  return (
    <>
      <LinkTile title={link.title} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13.5px] font-medium text-ink">{link.title}</span>
        <span className="block truncate text-[11.5px] text-ink-muted">{hostOf(link.url)}</span>
      </span>
    </>
  );
}

export function LinksSection({ hub }: { hub: Hub }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  /** Undefined is closed, null adds a new link */
  const [dialog, setDialog] = useState<HubLink | null | undefined>();
  const words = plain(query).split(/\s+/).filter(Boolean);
  const shown = hub.links.filter((l) => {
    const text = plain(`${l.title} ${l.group} ${hostOf(l.url)}`);
    return words.every((w) => text.includes(w));
  });

  function go(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    const url =
      shown[0]?.url ??
      `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`;
    window.open(url, "_blank", "noopener,noreferrer");
    setQuery("");
  }

  return (
    <Panel
      icon={Link2}
      title="Links"
      action={
        <div className="flex gap-2">
          {hub.links.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              aria-pressed={editing}
              onClick={() => setEditing(!editing)}
              className={QUIET_BUTTON}
            >
              {editing ? "Done" : "Edit"}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setDialog(null)} className={QUIET_BUTTON}>
            <Plus /> Add
          </Button>
        </div>
      }
    >
      <form onSubmit={go} className="relative mb-4">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          type="search"
          enterKeyHint="go"
          aria-label="Open a link or search Google"
          placeholder="Open a link or search Google"
          className="h-11 w-full rounded-xl border border-line/[0.1] bg-canvas pr-3 pl-10 text-[14px] text-ink outline-none placeholder:text-ink-muted focus:border-[var(--ws-accent)]"
        />
      </form>

      {hub.links.length === 0 ? (
        <EmptyState
          icon={Link2}
          title="Your sites, one tap away"
          hint="Start with Canvas, your college email and the pages you open every day."
        >
          <Button onClick={() => setDialog(null)} className={ACCENT_BUTTON}>
            Add a link
          </Button>
        </EmptyState>
      ) : shown.length === 0 ? (
        <p className="py-3 text-center text-[13px] text-ink-soft">
          Press Enter to search Google for “{query.trim()}”.
        </p>
      ) : (
        <div className="space-y-4">
          {groupLinks(shown).map(({ group, links }) => (
            <div key={group}>
              <h3 className="mb-2 text-[12px] font-medium text-ink-soft">{group}</h3>
              <ul className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2 xl:grid-cols-3">
                {links.map((link, i) => (
                  <motion.li layout="position" key={link.id} className="min-w-0">
                    {editing ? (
                      <div className="rounded-xl border border-dashed border-line/[0.2] p-1">
                        <button
                          type="button"
                          onClick={() => setDialog(link)}
                          aria-label={`Edit ${link.title}`}
                          className="flex min-h-12 w-full min-w-0 items-center gap-2.5 rounded-lg p-1 text-left hover:bg-line/[0.05]"
                        >
                          <LinkLabel link={link} />
                          <Pencil className="mr-1 h-3.5 w-3.5 shrink-0 text-ink-soft" />
                        </button>
                        <div className="flex justify-between">
                          <button
                            type="button"
                            disabled={i === 0}
                            onClick={() => hub.move(link.id, -1)}
                            aria-label={`Move ${link.title} earlier`}
                            className={ICON_BUTTON}
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={i === links.length - 1}
                            onClick={() => hub.move(link.id, 1)}
                            aria-label={`Move ${link.title} later`}
                            className={ICON_BUTTON}
                          >
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <a href={link.url} target="_blank" rel="noreferrer" className={CARD}>
                        <LinkLabel link={link} />
                      </a>
                    )}
                  </motion.li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
      {dialog !== undefined && (
        <LinkDialog hub={hub} link={dialog} onClose={() => setDialog(undefined)} />
      )}
    </Panel>
  );
}
