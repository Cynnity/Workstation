import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { Shifts } from "@/hooks/useShifts";
import { HOLIDAYS, holidaysOff } from "@/lib/shifts";

/** Which holidays have no regular shifts. */
export function HolidaysCard({ shifts }: { shifts: Shifts }) {
  const [open, setOpen] = useState(false);
  const off = holidaysOff(shifts.state);
  const names = HOLIDAYS.filter((h) => off.includes(h.id)).map((h) => h.name);

  return (
    <section className="rounded-2xl border border-line/[0.08] bg-card p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold tracking-tight text-ink">Holidays off</h2>
        <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
          Choose
        </Button>
      </div>
      <p className="mt-3 text-[12.5px] text-ink-soft">
        {names.length > 0 ? `${names.join(", ")}. Every year, unless you put a day back.` : "None. Your regular shifts go on as usual."}
      </p>
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>Holidays off</DialogTitle>
              <DialogDescription className="text-ink-soft">
                No regular shifts on these days. Working one after all? Tap it in the calendar.
              </DialogDescription>
            </DialogHeader>
            <ul className="divide-y divide-line/[0.07]">
              {HOLIDAYS.map(({ id, name }) => (
                <li key={id}>
                  <label className="flex min-h-11 items-center justify-between gap-3 text-[13px] text-ink">
                    {name}
                    <Switch checked={off.includes(id)} onCheckedChange={(on) => shifts.setHoliday(id, on)} aria-label={`${name} off`} />
                  </label>
                </li>
              ))}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
