import { useState } from "react";
import { Eye, Pencil, Plus } from "lucide-react";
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
import {
  artCode, artUrl, BACKDROPS, emptyProfile, LOOKS, SHAPES, SOCIAL_KEYS, SOCIALS, toPage, type Idea, type SocialKey,
} from "@/lib/me";
import { ICON_PATHS } from "@/me/icons";
import type { DeadlockPlayer } from "@/types/games";
import type { MeProfile } from "@/types/hub";
import { MePreview } from "./MePreview";
import { ACCENT_BUTTON, QUIET_BUTTON } from "./parts";

const HEADING = "text-[13.5px] font-semibold text-ink";
const PLACES = ["First", "Second", "Third"];
const CHECK = "flex min-h-10 items-center gap-2.5 text-[13px] text-ink";
const BOX = "h-4 w-4 shrink-0 accent-[var(--ws-accent)]";
type AccountKey = SocialKey | "dc";
const ACCOUNTS: AccountKey[] = ["dc", ...SOCIAL_KEYS];
const nameOf = (key: AccountKey) => (key === "dc" ? "Discord" : SOCIALS[key].label);

function Logo({ name }: { name: AccountKey }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0 fill-current">
      <path d={ICON_PATHS[name]} />
    </svg>
  );
}

function Choice({ label, options, value, onChange }: { label: string; options: readonly string[]; value: number; onChange: (i: number) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-1">
      <span aria-hidden className="w-24 text-[12.5px] text-ink-soft">{label}</span>
      {options.map((option, i) => (
        <button key={option} type="button" aria-pressed={value === i} onClick={() => onChange(i)} className={`h-9 rounded-lg px-3 text-[12.5px] font-medium ${value === i ? "bg-[var(--ws-accent)] text-on-accent" : "bg-line/[0.05] text-ink-soft hover:text-ink"}`}>
          {option}
        </button>
      ))}
    </div>
  );
}

export function MeDialog({
  hub,
  ideas,
  player,
  onClose,
}: {
  hub: Hub;
  /** Suggested while typing the podium, with their covers */
  ideas: Idea[];
  /** The Deadlock player connected under Games */
  player: DeadlockPlayer | null;
  onClose: () => void;
}) {
  const [me, setMe] = useState<MeProfile>(() => ({ ...emptyProfile(), ...hub.me }));
  const [preview, setPreview] = useState(false);
  const set = (patch: Partial<MeProfile>) => setMe((prev) => ({ ...prev, ...patch }));
  const valueOf = (key: AccountKey) => (key === "dc" ? me.discord : (me.socials[key] ?? ""));
  const [accounts, setAccounts] = useState<AccountKey[]>(() => {
    const used = ACCOUNTS.filter((key) => valueOf(key));
    return used.length > 0 ? used : ["dc"];
  });
  const setAccount = (key: AccountKey, value: string) =>
    set(key === "dc" ? { discord: value } : { socials: { ...me.socials, [key]: value } });
  const page = toPage({ ...me, name: me.name.trim() || "Your name" }, hub.links, { ideas, player });
  const coverOf = (title: string) =>
    artUrl(artCode(ideas.find((i) => i.title.toLowerCase() === title.trim().toLowerCase())?.image));

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!me.name.trim()) return;
    hub.saveMe(me);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-lg lg:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="text-lg">My page</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Anyone with the link can see what you fill in here, and nothing else.
          </DialogDescription>
        </DialogHeader>
        <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-[1fr_20rem]">
          <form onSubmit={save} className={`min-w-0 space-y-6 lg:max-h-[68dvh] lg:overflow-y-auto lg:pr-3 ${preview ? "max-lg:hidden" : ""}`}>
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
              <div>
                <label htmlFor="me-now" className={LABEL}>Right now</label>
                <input id="me-now" value={me.now ?? ""} onChange={(e) => set({ now: e.target.value })} maxLength={60} placeholder="Counting down to Japan" className={FIELD} />
              </div>
              {player?.avatar && (
                <label className={CHECK}>
                  <input type="checkbox" checked={me.showPicture ?? false} onChange={(e) => set({ showPicture: e.target.checked })} className={BOX} />
                  <img src={player.avatar} alt="" className="h-7 w-7 rounded-full" />
                  Use my Steam picture
                </label>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className={HEADING}>Style</h3>
              <div role="group" aria-label="Color" className="flex flex-wrap items-center gap-1.5">
                <span aria-hidden className="w-24 text-[12.5px] text-ink-soft">Color</span>
                {LOOKS.map((look, i) => (
                  <button
                    key={look.name}
                    type="button"
                    aria-label={look.name}
                    title={look.name}
                    aria-pressed={me.look === i}
                    onClick={() => set({ look: i })}
                    className={`h-9 w-9 rounded-full border-4 ${me.look === i ? "border-ink" : "border-transparent"}`}
                    style={{ background: `linear-gradient(135deg, ${look.accent} 50%, ${look.from} 50%)`, backgroundClip: "padding-box" }}
                  />
                ))}
              </div>
              <Choice label="Background" options={BACKDROPS} value={me.backdrop ?? 0} onChange={(backdrop) => set({ backdrop })} />
              <Choice label="Buttons" options={SHAPES} value={me.shape ?? 0} onChange={(shape) => set({ shape })} />
            </div>

            <div className="space-y-2">
              <h3 className={HEADING}>Usernames</h3>
              {accounts.map((key) => (
                <div key={key} className="flex items-center gap-2.5">
                  <label htmlFor={`me-${key}`} className="flex w-28 shrink-0 items-center gap-2 text-[12.5px] text-ink-soft">
                    <Logo name={key} /> {nameOf(key)}
                  </label>
                  <input
                    id={`me-${key}`}
                    value={valueOf(key)}
                    onChange={(e) => setAccount(key, e.target.value)}
                    maxLength={200}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="Username"
                    className={FIELD}
                  />
                </div>
              ))}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ACCOUNTS.filter((key) => !accounts.includes(key)).map((key) => (
                  <button key={key} type="button" aria-label={`Add ${nameOf(key)}`} onClick={() => setAccounts([...accounts, key])} className="flex h-9 items-center gap-2 rounded-full border border-line/[0.12] px-3 text-[12.5px] text-ink-soft hover:bg-line/[0.06] hover:text-ink">
                    <Logo name={key} /> {nameOf(key)} <Plus className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h3 className={HEADING}>Podium</h3>
              <div>
                <label htmlFor="me-podium" className={LABEL}>Your top 3 of what?</label>
                <input id="me-podium" value={me.podiumTitle} onChange={(e) => set({ podiumTitle: e.target.value })} maxLength={40} placeholder="Favorite anime" className={FIELD} />
              </div>
              {PLACES.map((place, i) => {
                const cover = coverOf(me.podium[i] ?? "");
                return (
                  <div key={place} className="grid grid-cols-[4rem_1fr_2.25rem] items-center gap-1">
                    <label htmlFor={`me-place-${i}`} className="text-[12.5px] text-ink-soft">{place}</label>
                    <input
                      id={`me-place-${i}`}
                      list="me-ideas"
                      value={me.podium[i] ?? ""}
                      onChange={(e) => set({ podium: PLACES.map((_, n) => (n === i ? e.target.value : (me.podium[n] ?? ""))) })}
                      maxLength={50}
                      className={FIELD}
                    />
                    {cover ? <img src={cover} alt="" className="h-10 w-7 justify-self-end rounded object-cover" /> : <span />}
                  </div>
                );
              })}
              <p className="text-[12px] text-ink-muted">Anime you follow and games in your library come with their cover.</p>
              <datalist id="me-ideas">
                {ideas.map((idea, i) => (
                  <option key={i} value={idea.title} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1">
              <h3 className={HEADING}>Also show</h3>
              {player && (
                <label className={CHECK}>
                  <input type="checkbox" checked={me.showDeadlock ?? false} onChange={(e) => set({ showDeadlock: e.target.checked })} className={BOX} />
                  My Deadlock rank and stats
                </label>
              )}
              {hub.links.map((link) => (
                <label key={link.id} className={CHECK}>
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
                    className={BOX}
                  />
                  <span className="truncate">{link.title}</span>
                  <span className="truncate text-[12px] text-ink-muted">{hostOf(link.url)}</span>
                </label>
              ))}
              {!player && hub.links.length === 0 && (
                <p className="text-[12.5px] text-ink-soft">Links you add to your Hub, such as a portfolio, can be picked here.</p>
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
          <MePreview page={page} className={`mx-auto h-[62dvh] w-full max-w-80 lg:h-[68dvh] ${preview ? "" : "max-lg:hidden"}`} />
        </div>
        <Button type="button" variant="outline" size="lg" onClick={() => setPreview(!preview)} className={`sticky bottom-0 bg-raised! lg:hidden ${QUIET_BUTTON}`}>
          {preview ? <Pencil /> : <Eye />} {preview ? "Keep editing" : "Preview"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
