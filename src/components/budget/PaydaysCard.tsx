import { useState, type FormEvent } from "react";
import { Settings2 } from "lucide-react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Shifts } from "@/hooks/useShifts";
import { formatCurrency, formatMonthLabel } from "@/lib/budget";
import { monthPay, type PayPeriod, type PeriodPay } from "@/lib/pay";
import { formatHours, formatRange, hoursIn } from "@/lib/shifts";
import { shortDate } from "@/lib/when";
import type { MonthKey } from "@/types/budget";

type Payday = PayPeriod & PeriodPay;

/** Paydays in a month, with what they should bring in. */
export function PaydaysCard({ shifts, month, onSetUp }: { shifts: Shifts; month: MonthKey; onSetUp: () => void }) {
  const { state } = shifts;
  const pay = monthPay(state, month);
  const [entering, setEntering] = useState<Payday | null>(null);

  return (
    <section className="rounded-2xl border border-line/[0.08] bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold tracking-tight text-ink">Paydays in {formatMonthLabel(month)}</h2>
        <Button variant="outline" size="sm" onClick={onSetUp}>
          <Settings2 className="h-3.5 w-3.5" />
          {pay ? "Settings" : "Set up pay"}
        </Button>
      </div>
      {!pay ? (
        <p className="mt-3 text-[12.5px] text-ink-soft">Add your hourly rate and pay period to see what each payday should bring in.</p>
      ) : (
        <>
          <ul className="mt-3 divide-y divide-line/[0.07]">
            {pay.periods.map((p) => (
              <li key={p.from} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 text-[12px] text-ink-soft">
                  <div className="text-[13.5px] font-medium text-ink">{shortDate(p.payday, true)}</div>
                  <div>
                    {formatRange(p)}, {formatHours(hoursIn(state, p.from, p.to).total)}
                  </div>
                  <div>{formatCurrency(p.gross, true)} before taxes (estimate)</div>
                  {p.extras !== undefined && <div>{formatCurrency(p.extras, true)} commission and bonuses</div>}
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-mono text-[14px] font-medium text-ink">{formatCurrency(p.amount, true)}</div>
                  <div className="text-[11.5px] text-ink-soft">
                    {p.takeHome !== undefined ? "Paid" : p.beforeTaxes ? "Before taxes" : "Take-home estimate"}
                  </div>
                  <Button variant="outline" size="sm" className="mt-1.5" onClick={() => setEntering(p)}>
                    {p.takeHome !== undefined || p.extras !== undefined ? "Edit" : "Enter pay"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-ink-soft">
            {pay.beforeTaxes
              ? "Enter what you were paid once, and the app starts to estimate your take-home pay."
              : "Take-home is estimated from your last few paychecks."}{" "}
            Overtime counts at your normal rate.
          </p>
        </>
      )}
      {entering && (
        <PaycheckDialog
          payday={entering}
          onClose={() => setEntering(null)}
          onSave={(paid) => shifts.savePaycheck(entering.from, paid)}
        />
      )}
    </section>
  );
}

function PaycheckDialog({
  payday,
  onSave,
  onClose,
}: {
  payday: Payday;
  onSave: (paid: { takeHome?: number; extras?: number }) => void;
  onClose: () => void;
}) {
  const [takeHome, setTakeHome] = useState(payday.takeHome === undefined ? "" : String(payday.takeHome));
  const [extras, setExtras] = useState(payday.extras === undefined ? "" : String(payday.extras));
  const amount = (text: string) => (text.trim() === "" ? undefined : Math.max(0, Math.round(Number(text) * 100) / 100));

  function save(e: FormEvent) {
    e.preventDefault();
    onSave({ takeHome: amount(takeHome), extras: amount(extras) });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Paid on {shortDate(payday.payday, true)}</DialogTitle>
          <DialogDescription className="text-ink-soft">For {formatRange(payday)}. Leave a field empty to clear it.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={save}>
          <label className="block">
            <span className={LABEL}>Take-home pay, without commission and bonuses ($)</span>
            <input type="number" inputMode="decimal" min={0} step="0.01" value={takeHome} onChange={(e) => setTakeHome(e.target.value)} className={FIELD} />
          </label>
          <label className="block">
            <span className={LABEL}>Commission and bonuses ($)</span>
            <input type="number" inputMode="decimal" min={0} step="0.01" value={extras} onChange={(e) => setExtras(e.target.value)} className={FIELD} />
          </label>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="accent" type="submit">
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
