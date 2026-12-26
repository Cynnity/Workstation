import { useState } from "react";
import { Plus } from "lucide-react";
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
import { hostOf, normalizeUrl, SUGGESTED_LINKS } from "@/lib/hub";
import type { HubLink } from "@/types/hub";
import { ACCENT_BUTTON } from "./parts";

export function LinkDialog({
  hub,
  link,
  onClose,
}: {
  hub: Hub;
  /** Null adds a new one */
  link: HubLink | null;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(link?.title ?? "");
  const [url, setUrl] = useState(link?.url ?? "");
  const [group, setGroup] = useState(link?.group ?? "College");
  const address = normalizeUrl(url);
  const groups = [...new Set(["College", "Daily", "Fun", ...hub.links.map((l) => l.group)])];
  const taken = new Set(hub.links.map((l) => hostOf(l.url)));
  const suggestions = SUGGESTED_LINKS.filter((s) => !taken.has(hostOf(s.url)));

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!address) return;
    hub.saveLink(
      {
        title: title.trim() || hostOf(address),
        url: address,
        group: group.trim() || "Links",
      },
      link?.id,
    );
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{link ? "Edit link" : "Add a link"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            For Canvas, open it in your browser and copy the address.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor="link-url" className={LABEL}>Address</label>
            <input
              id="link-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="yourcollege.instructure.com"
              aria-invalid={url.trim() !== "" && !address}
              className={FIELD}
            />
            {url.trim() !== "" && !address && (
              <p className="mt-1 text-[12px] text-warn">Type a website, such as canvas.edu.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="link-title" className={LABEL}>Name</label>
              <input
                id="link-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={address ? hostOf(address) : "Canvas"}
                maxLength={40}
                className={FIELD}
              />
            </div>
            <div>
              <label htmlFor="link-group" className={LABEL}>Section</label>
              <input
                id="link-group"
                list="link-groups"
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                maxLength={30}
                className={FIELD}
              />
              <datalist id="link-groups">
                {groups.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="flex justify-between gap-2">
            {link ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  hub.remove("links", link.id);
                  onClose();
                }}
              >
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={!address} className={ACCENT_BUTTON}>
              {link ? "Save" : "Add"}
            </Button>
          </div>
        </form>
        {!link && suggestions.length > 0 && (
          <div>
            <h3 className="mb-2 text-[12px] font-medium text-ink-soft">Or tap to add</h3>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s.url}
                  type="button"
                  onClick={() => hub.saveLink(s)}
                  className="flex h-9 items-center gap-1.5 rounded-full border border-line/[0.12] bg-line/[0.03] px-3 text-[12.5px] text-ink hover:bg-line/[0.08]"
                >
                  <Plus className="h-3.5 w-3.5 text-[var(--ws-accent)]" />
                  {s.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
