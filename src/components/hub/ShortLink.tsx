import { useEffect, useState, type FormEvent } from "react";
import { ExternalLink } from "lucide-react";
import { FIELD } from "@/components/formStyles";
import { useToast } from "@/components/ToastProvider";
import { Button } from "@/components/ui/button";
import { cleanSlug, decodePage, editUrl, pageFile, publishUrl, shortUrl, slugProblem } from "@/lib/me";
import { QUIET_BUTTON } from "./parts";

const CHECK_MS = 30_000;

/** What is online under a short name: its code, null for nothing, undefined while unknown. */
export function usePublished(slug: string | undefined, code: string) {
  const [online, setOnline] = useState<{ slug: string; code: string | null }>();
  const [same, setSame] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let stale = false;
    const check = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch(`${shortUrl("me")}p/${slug}.json`, { cache: "no-cache" });
        const page = res.ok ? ((await res.json()) as { page?: string }).page : undefined;
        if (!stale && (res.ok || res.status === 404)) setOnline({ slug, code: page || null });
      } catch {
        // Offline: what was known stays
      }
    };
    void check();
    const timer = window.setInterval(() => void check(), CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      stale = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [slug]);

  const published = online && online.slug === slug ? online.code : undefined;
  // Browsers pack the same page differently, so the pages are compared
  useEffect(() => {
    if (!published || !code) return;
    let stale = false;
    void Promise.all([decodePage(published), decodePage(code)]).then(([a, b]) => {
      if (!stale) setSame(JSON.stringify(a) === JSON.stringify(b));
    });
    return () => {
      stale = true;
    };
  }, [published, code]);
  return { published, same };
}

export function ShortLink({
  slug,
  code,
  published,
  same,
  onSave,
}: {
  slug: string | undefined;
  code: string;
  published: string | null | undefined;
  same: boolean;
  onSave: (slug: string | undefined) => void;
}) {
  const { show } = useToast();
  const [text, setText] = useState<string | null>(null);
  const typed = cleanSlug(text ?? "");
  const problem = slugProblem(typed);
  const readable = (name: string) => shortUrl(name).replace(/^https?:\/\//, "").replace(/\/$/, "");

  function save(e: FormEvent) {
    e.preventDefault();
    if (problem) return;
    onSave(typed);
    setText(null);
  }

  if (!slug || text !== null) {
    return (
      <form onSubmit={save} className="mt-3 rounded-xl border border-line/[0.08] bg-line/[0.02] p-3">
        <label className="block text-[12.5px] font-medium text-ink" htmlFor="short-name">
          Pick a short link
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="short-name"
            value={text ?? ""}
            onChange={(e) => setText(e.target.value)}
            placeholder="yourname"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className={FIELD}
          />
          <Button type="submit" variant="accent" disabled={Boolean(problem)}>
            Use it
          </Button>
        </div>
        <p className="mt-1.5 text-[12px] break-all text-ink-soft" aria-live="polite">
          {text && problem ? problem : readable(typed || "yourname")}
        </p>
      </form>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-line/[0.08] bg-line/[0.02] p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 text-[13px] font-medium break-all text-ink">{readable(slug)}</span>
        <Button variant="ghost" size="sm" onClick={() => setText(slug)}>
          Rename
        </Button>
      </div>
      {published === undefined && <p className="mt-1 text-[12px] text-ink-soft">Checking if it’s online…</p>}
      {published && same && <p className="mt-1 text-[12px] text-good">Online. Share and QR use this link.</p>}
      {published === null && (
        <>
          <p className="mt-1 text-[12px] text-ink-soft">
            Not online yet. GitHub opens with everything filled in: press Commit changes there, and it works a few minutes later. Anyone can see what’s on your page.
          </p>
          <Button asChild variant="accent" className="mt-2">
            <a href={publishUrl(slug, code)} target="_blank" rel="noreferrer">
              <ExternalLink /> Put it online
            </a>
          </Button>
        </>
      )}
      {published && !same && (
        <>
          <p className="mt-1 text-[12px] text-ink-soft">
            It still shows your page from before your last change. Update copies the new one: on GitHub, select all the text, paste, and press Commit changes.
          </p>
          <Button asChild variant="outline" className={`mt-2 ${QUIET_BUTTON}`}>
            <a
              href={editUrl(slug)}
              target="_blank"
              rel="noreferrer"
              onClick={() =>
                void navigator.clipboard.writeText(pageFile(code)).then(
                  () => show({ key: "me", message: "New page copied", durationMs: 4_000 }),
                  () => show({ key: "me", message: "Couldn’t copy the new page", durationMs: 6_000 }),
                )
              }
            >
              <ExternalLink /> Update
            </a>
          </Button>
        </>
      )}
    </div>
  );
}
