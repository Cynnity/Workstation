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
import { hostOf } from "@/lib/hub";
import { emptyProfile, LOOKS, SOCIAL_KEYS, SOCIALS } from "@/lib/me";
import type { MeProfile } from "@/types/hub";
import { ACCENT_BUTTON } from "./parts";

const HEADING = "text-[13px] font-semibold text-ink";
const PLACES = ["First", "Second", "Third"];

export function MeDialog({
  hub,
  ideas,
  onClose,
}: {
  hub: Hub;
  /** Suggested while typing the podium */
  ideas: string[];
  onClose: () => void;
}) {
  const [me, setMe] = useState<MeProfile>(() => ({ ...emptyProfile(), ...hub.me }));
  const set = (patch: Partial<MeProfile>) => setMe((prev) => ({ ...prev, ...patch }));

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!me.name.trim()) return;
    hub.saveMe(me);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-lg">My page</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Anyone with the link can see what you fill in here, and nothing else.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <div className="space-y-3">
            <div className="grid grid-cols-[1fr_5rem] gap-2">
              <div>
                <label htmlFor="me-name" className={LABEL}>Name</label>
                <input id="me-name" value={me.name} onChange={(e) => set({ name: e.target.value })} maxLength={40} placeholder="What people call you" className={FIELD} />
              </div>
              <div>
                <label htmlFor="me-emoji" className={LABEL}>Emoji</label>
                <input id="me-emoji" value={me.emoji} onChange={(e) => set({ emoji: e.target.value })} maxLength={8} placeholder="🌸" className={FIELD} />
              </div>
            </div>
            <div>
              <label htmlFor="me-bio" className={LABEL}>About you</label>
              <textarea id="me-bio" value={me.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={200} rows={2} className={FIELD} />
            </div>
            <div role="group" aria-label="Color" className="flex flex-wrap gap-2">
              {LOOKS.map((look, i) => (
                <button
                  key={look.name}
                  type="button"
                  aria-label={look.name}
                  title={look.name}
                  aria-pressed={me.look === i}
                  onClick={() => set({ look: i })}
                  className={`h-10 w-10 rounded-full border-4 ${me.look === i ? "border-ink" : "border-transparent"}`}
                  style={{ background: `linear-gradient(135deg, ${look.accent} 50%, ${look.from} 50%)`, backgroundClip: "padding-box" }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className={HEADING}>Usernames</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="me-discord" className={LABEL}>Discord</label>
                <input id="me-discord" value={me.discord} onChange={(e) => set({ discord: e.target.value })} maxLength={60} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={FIELD} />
              </div>
              {SOCIAL_KEYS.map((key) => (
                <div key={key}>
                  <label htmlFor={`me-${key}`} className={LABEL}>{SOCIALS[key].label}</label>
                  <input
                    id={`me-${key}`}
                    value={me.socials[key] ?? ""}
                    onChange={(e) => set({ socials: { ...me.socials, [key]: e.target.value } })}
                    maxLength={200}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className={FIELD}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className={HEADING}>Podium</h3>
            <div>
              <label htmlFor="me-podium" className={LABEL}>Your top 3 of what?</label>
              <input id="me-podium" value={me.podiumTitle} onChange={(e) => set({ podiumTitle: e.target.value })} maxLength={40} placeholder="Favorite anime" className={FIELD} />
            </div>
            {PLACES.map((place, i) => (
              <div key={place} className="grid grid-cols-[4rem_1fr] items-center">
                <label htmlFor={`me-place-${i}`} className="text-[12px] text-ink-soft">{place}</label>
                <input
                  id={`me-place-${i}`}
                  list="me-ideas"
                  value={me.podium[i] ?? ""}
                  onChange={(e) => set({ podium: PLACES.map((_, n) => (n === i ? e.target.value : (me.podium[n] ?? ""))) })}
                  maxLength={50}
                  className={FIELD}
                />
              </div>
            ))}
            <datalist id="me-ideas">
              {ideas.map((idea) => (
                <option key={idea} value={idea} />
              ))}
            </datalist>
          </div>

          <div className="space-y-1">
            <h3 className={HEADING}>Links to show</h3>
            {hub.links.length === 0 ? (
              <p className="text-[12.5px] text-ink-soft">
                Links you add to your Hub, such as a portfolio, can be picked here.
              </p>
            ) : (
              hub.links.map((link) => (
                <label key={link.id} className="flex min-h-10 items-center gap-2.5 text-[13px] text-ink">
                  <input
                    type="checkbox"
                    checked={me.linkIds.includes(link.id)}
                    onChange={(e) =>
                      set({
                        linkIds: e.target.checked
                          ? [...me.linkIds, link.id]
                          : me.linkIds.filter((id) => id !== link.id),
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-[var(--ws-accent)]"
                  />
                  <span className="truncate">{link.title}</span>
                  <span className="truncate text-[12px] text-ink-muted">{hostOf(link.url)}</span>
                </label>
              ))
            )}
          </div>

          <div className="flex justify-between gap-2">
            {hub.me ? (
              <Button type="button" variant="destructive" onClick={() => { hub.saveMe(null); onClose(); }}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={!me.name.trim()} className={ACCENT_BUTTON}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
