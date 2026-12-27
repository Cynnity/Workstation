import { useEffect, useRef, useState } from "react";
import { encodePage, type MePage } from "@/lib/me";

/** The real page in a phone-shaped frame, following the form while it's filled in. */
export function MePreview({ page, className = "" }: { page: MePage; className?: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [first, setFirst] = useState("");
  const startedRef = useRef(false);
  const json = JSON.stringify(page);

  useEffect(() => {
    let stale = false;
    const timer = window.setTimeout(() => {
      void encodePage(JSON.parse(json) as MePage).then((code) => {
        if (stale) return;
        const url = `${import.meta.env.BASE_URL}me/index.html#${code}`;
        if (startedRef.current) {
          // Replacing keeps every typed letter out of the browser's history
          frameRef.current?.contentWindow?.location.replace(url);
        } else {
          startedRef.current = true;
          setFirst(url);
        }
      });
    }, startedRef.current ? 250 : 0);
    return () => {
      stale = true;
      window.clearTimeout(timer);
    };
  }, [json]);

  return (
    <div className={`overflow-hidden rounded-[1.75rem] border-4 border-line/[0.14] bg-black ${className}`}>
      {first && <iframe ref={frameRef} src={first} title="Preview of your page" className="h-full w-full" />}
    </div>
  );
}
