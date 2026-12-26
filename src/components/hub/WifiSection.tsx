import { useState } from "react";
import { Pencil, Plus, QrCode, Wifi } from "lucide-react";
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
import { wifiCode } from "@/lib/me";
import type { WifiNetwork } from "@/types/hub";
import { ACCENT_BUTTON, ICON_BUTTON, Panel, QUIET_BUTTON } from "./parts";
import { QrDialog } from "./QrDialog";

function WifiDialog({ hub, network, onClose }: { hub: Hub; network: WifiNetwork | null; onClose: () => void }) {
  const [name, setName] = useState(network?.name ?? "");
  const [password, setPassword] = useState(network?.password ?? "");
  const [visible, setVisible] = useState(false);
  // Protected networks need at least 8 characters
  const short = password !== "" && password.length < 8;

  function save(e: React.FormEvent) {
    e.preventDefault();
    if (!name || short) return;
    hub.saveWifi({ name, password }, network?.id);
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid-cols-1 border-line/[0.1] bg-sidebar text-ink sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-lg">{network ? "Edit Wi-Fi" : "Add Wi-Fi"}</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Never on your public page. It’s saved with your other data, including in your own Dropbox if you sync.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} autoComplete="off" className="space-y-3">
          <div>
            <label htmlFor="wifi-name" className={LABEL}>Network name, exactly as it appears</label>
            <input id="wifi-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={32} autoCapitalize="none" autoCorrect="off" spellCheck={false} className={FIELD} />
          </div>
          <div>
            <label htmlFor="wifi-password" className={LABEL}>Password (leave empty if it has none)</label>
            <div className="flex gap-2">
              <input
                id="wifi-password"
                type={visible ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={63}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className={FIELD}
              />
              <Button type="button" variant="outline" size="lg" onClick={() => setVisible(!visible)} className={QUIET_BUTTON}>
                {visible ? "Hide" : "Show"}
              </Button>
            </div>
            {short && <p className="mt-1 text-[12px] text-warn">Wi-Fi passwords have at least 8 characters.</p>}
          </div>
          <div className="flex justify-between gap-2">
            {network ? (
              <Button type="button" variant="destructive" onClick={() => { hub.remove("wifi", network.id); onClose(); }}>
                Delete
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" disabled={!name || short} className={ACCENT_BUTTON}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WifiSection({ hub }: { hub: Hub }) {
  const [dialog, setDialog] = useState<WifiNetwork | null | undefined>();
  const [shown, setShown] = useState<WifiNetwork | null>(null);
  const networks = hub.wifi ?? [];
  return (
    <Panel
      icon={Wifi}
      title="Guest Wi-Fi"
      action={
        <Button size="sm" variant="outline" onClick={() => setDialog(null)} className={QUIET_BUTTON}>
          <Plus /> Add
        </Button>
      }
    >
      {networks.length === 0 ? (
        <p className="text-[13px] text-ink-soft">Friends scan a code and they’re online. Only you can open it.</p>
      ) : (
        <ul className="space-y-1.5">
          {networks.map((network) => (
            <li key={network.id} className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShown(network)}
                className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border border-line/[0.08] bg-line/[0.025] px-3 text-left hover:border-line/[0.2] hover:bg-line/[0.05]"
              >
                <QrCode className="h-5 w-5 shrink-0 text-[var(--ws-accent)]" />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink">{network.name}</span>
                <span className="shrink-0 text-[12px] text-ink-soft">Show code</span>
              </button>
              <button type="button" onClick={() => setDialog(network)} aria-label={`Edit ${network.name}`} className={ICON_BUTTON}>
                <Pencil className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {dialog !== undefined && <WifiDialog hub={hub} network={dialog} onClose={() => setDialog(undefined)} />}
      {shown && (
        <QrDialog title={shown.name} hint="Scan it with a phone camera to join." text={wifiCode(shown.name, shown.password)} onClose={() => setShown(null)} />
      )}
    </Panel>
  );
}
