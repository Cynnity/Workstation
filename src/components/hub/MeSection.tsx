import { useEffect, useState } from "react";
import { ExternalLink, IdCard, QrCode, Share2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import type { Hub } from "@/hooks/useHub";
import { encodePage, LOOKS, pageUrl, pictureUrl, shortUrl, toPage, type Idea, type MePage } from "@/lib/me";
import type { DeadlockPlayer } from "@/types/games";
import { MeDialog } from "./MeDialog";
import { Panel, QUIET_BUTTON } from "./parts";
import { QrDialog } from "./QrDialog";
import { ShortLink, usePublished } from "./ShortLink";

export function MeSection({ hub, ideas, player }: { hub: Hub; ideas: Idea[]; player: DeadlockPlayer | null }) {
  const { show } = useToast();
  const { me, links } = hub;
  const [open, setOpen] = useState<"edit" | "qr" | null>(null);
  const [code, setCode] = useState("");
  const { published, same } = usePublished(me?.slug, code);
  const url = !code ? "" : me?.slug && published ? shortUrl(me.slug) : pageUrl(code);

  const page = me ? toPage(me, links, { ideas, player }) : null;
  const json = page && JSON.stringify(page);
  useEffect(() => {
    if (!json) return;
    let stale = false;
    void encodePage(JSON.parse(json) as MePage).then((next) => {
      if (!stale) setCode(next);
    });
    return () => {
      stale = true;
    };
  }, [json]);

  async function share() {
    // Phones have a share menu; elsewhere the link is copied
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: me?.name, url });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      show({ key: "me", message: "Link copied", durationMs: 4_000 });
    } catch {
      show({ key: "me", message: "Couldn’t copy the link", detail: "Use Open and copy it from there.", durationMs: 6_000 });
    }
  }

  const look = LOOKS[me?.look ?? 0] ?? LOOKS[0];
  return (
    <Panel
      icon={IdCard}
      title="My page"
      action={
        <Button size="sm" variant="outline" onClick={() => setOpen("edit")} className={QUIET_BUTTON}>
          {me ? "Edit" : "Make it"}
        </Button>
      }
    >
      {me ? (
        <>
          <div
            className="flex items-center gap-3 rounded-xl p-3 text-white"
            style={{ background: `linear-gradient(120deg, ${look.from}, ${look.to})` }}
          >
            <span
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[22px] font-semibold"
              style={{ backgroundColor: look.accent, color: look.to }}
            >
              {page?.picture ? (
                <img src={pictureUrl(page.picture)} alt="" className="h-full w-full rounded-full" />
              ) : (
                me.emoji || [...me.name][0]?.toUpperCase()
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold">{me.name}</span>
              {me.bio && <span className="block truncate text-[12.5px] text-white/80">{me.bio}</span>}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Button variant="outline" size="lg" disabled={!url} onClick={() => void share()} className={QUIET_BUTTON}>
              <Share2 /> Share
            </Button>
            <Button variant="outline" size="lg" disabled={!url} onClick={() => setOpen("qr")} className={QUIET_BUTTON}>
              <QrCode /> QR
            </Button>
            <Button asChild variant="outline" size="lg" className={QUIET_BUTTON}>
              <a href={url || undefined} target="_blank" rel="noreferrer">
                <ExternalLink /> Open
              </a>
            </Button>
          </div>
          <ShortLink slug={me.slug} code={code} published={published} same={same} onSave={(slug) => hub.saveMe({ ...me, slug })} />
          {!published && (
            <p className="mt-2.5 text-[12px] text-ink-muted">
              Until then, your page is stored in the long link itself, so share it again after changing something.
            </p>
          )}
        </>
      ) : (
        <p className="text-[13px] text-ink-soft">
          One link with your Discord, socials and favorites to send to people.
        </p>
      )}
      {open === "edit" && <MeDialog hub={hub} ideas={ideas} player={player} onClose={() => setOpen(null)} />}
      {open === "qr" && me && (
        <QrDialog title={me.name} hint="Scan it with a phone camera to open your page." text={url} onClose={() => setOpen(null)} />
      )}
    </Panel>
  );
}
