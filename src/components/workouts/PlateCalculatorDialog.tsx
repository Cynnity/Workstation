import { useEffect, useMemo, useState } from "react";
import { Disc3 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { UnitSystem } from "@/types/workouts";

interface PlateCalculatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialWeight: number;
  unit: UnitSystem;
  onApplyWeight?: (weight: number) => void;
}

const PLATES_LB = [
  { wt: 45, h: 68, color: "#3b82f6" },
  { wt: 35, h: 62, color: "#eab308" },
  { wt: 25, h: 56, color: "#22c55e" },
  { wt: 10, h: 46, color: "#e5e5e5" },
  { wt: 5, h: 38, color: "#ef4444" },
  { wt: 2.5, h: 30, color: "#a1a1aa" },
];

const PLATES_KG = [
  { wt: 25, h: 68, color: "#ef4444" },
  { wt: 20, h: 64, color: "#3b82f6" },
  { wt: 15, h: 58, color: "#eab308" },
  { wt: 10, h: 50, color: "#22c55e" },
  { wt: 5, h: 42, color: "#e5e5e5" },
  { wt: 2.5, h: 34, color: "#a1a1aa" },
  { wt: 1.25, h: 28, color: "#71717a" },
];

export function PlateCalculatorDialog({
  open,
  onOpenChange,
  initialWeight,
  unit,
  onApplyWeight,
}: PlateCalculatorDialogProps) {
  const barWeight = unit === "kg" ? 20 : 45;
  const [target, setTarget] = useState(
    Math.max(barWeight, initialWeight || barWeight),
  );

  // Sync target whenever dialog opens for a specific barbell set
  useEffect(() => {
    if (open) {
      setTarget(Math.max(barWeight, initialWeight || barWeight));
    }
  }, [open, initialWeight, barWeight]);

  const effectiveWeight = target;

  const { perSide, remainder, achieved } = useMemo(() => {
    const palette = unit === "kg" ? PLATES_KG : PLATES_LB;
    let remainingSide = Math.max(0, (effectiveWeight - barWeight) / 2);
    const stack: { wt: number; h: number; color: string }[] = [];

    for (const plate of palette) {
      while (remainingSide + 0.001 >= plate.wt && stack.length < 10) {
        stack.push(plate);
        remainingSide -= plate.wt;
      }
    }
    const sideTotal = stack.reduce((s, p) => s + p.wt, 0);
    return {
      perSide: stack,
      remainder: Math.round(remainingSide * 2 * 100) / 100,
      achieved: Math.round((barWeight + sideTotal * 2) * 100) / 100,
    };
  }, [effectiveWeight, barWeight, unit]);

  const counts = useMemo(() => {
    const map = new Map<number, number>();
    for (const p of perSide) map.set(p.wt, (map.get(p.wt) ?? 0) + 1);
    return Array.from(map.entries());
  }, [perSide]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setTarget(Math.max(barWeight, initialWeight || barWeight));
        onOpenChange(next);
      }}
    >
      <DialogContent className="border-white/[0.1] bg-[#191919] text-[#ececea] sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Disc3
              className="h-4 w-4"
              style={{ color: "var(--ws-accent)" }}
            />
            Barbell Plate Calculator
          </DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            Standard {barWeight} {unit} Olympic bar · plates shown per side.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setTarget((w) => Math.max(barWeight, w - (unit === "kg" ? 2.5 : 5)))
              }
              className="h-10 rounded-lg border border-white/[0.1] bg-[#202020] px-3 font-mono text-sm text-[#ececea] hover:bg-white/[0.08]"
            >
              -{unit === "kg" ? "2.5" : "5"}
            </button>
            <input
              type="number"
              inputMode="decimal"
              min={barWeight}
              step={unit === "kg" ? 2.5 : 5}
              value={target}
              onChange={(e) => setTarget(Number.parseFloat(e.target.value) || barWeight)}
              className="h-10 flex-1 rounded-lg border border-white/[0.1] bg-[#141414] px-3 text-center font-mono text-lg font-semibold text-[#ececea] outline-none"
            />
            <button
              type="button"
              onClick={() => setTarget((w) => w + (unit === "kg" ? 2.5 : 5))}
              className="h-10 rounded-lg border border-white/[0.1] bg-[#202020] px-3 font-mono text-sm text-[#ececea] hover:bg-white/[0.08]"
            >
              +{unit === "kg" ? "2.5" : "5"}
            </button>
          </div>

          {/* Visual Barbell Sleeve */}
          <div
            className="flex h-28 items-center justify-center rounded-xl border border-white/[0.08] px-4"
            style={{ backgroundColor: "var(--bg-canvas)" }}
          >
            <div className="flex items-center">
              {/* Bar shaft */}
              <div className="h-3 w-12 rounded-l bg-zinc-500/70" />
              {/* Collar */}
              <div className="h-7 w-2.5 rounded-sm bg-zinc-400" />
              {/* Loaded Plates */}
              <div className="flex items-center gap-[3px] pl-[3px]">
                {perSide.length === 0 ? (
                  <span className="pl-3 font-mono text-[11px] text-[#6e6e6b]">
                    Empty bar ({barWeight} {unit})
                  </span>
                ) : (
                  perSide.map((p, idx) => (
                    <div
                      key={idx}
                      title={`${p.wt} ${unit}`}
                      className="flex w-4 items-center justify-center rounded-[3px] border border-black/40 font-mono text-[8px] font-bold text-[#141414] shadow"
                      style={{ height: `${p.h}px`, backgroundColor: p.color }}
                    >
                      <span className="-rotate-90 whitespace-nowrap">
                        {p.wt}
                      </span>
                    </div>
                  ))
                )}
              </div>
              {/* Sleeve end */}
              <div className="ml-[2px] h-2.5 w-8 rounded-r bg-zinc-600/60" />
            </div>
          </div>

          {/* Text breakdown */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex flex-wrap gap-1.5">
              {counts.length === 0 ? (
                <span className="text-[#6e6e6b]">No plates needed</span>
              ) : (
                counts.map(([wt, qty]) => (
                  <span
                    key={wt}
                    className="rounded-md border border-white/[0.09] bg-[#202020] px-2 py-0.5 font-mono text-[11px] text-[#ececea]"
                  >
                    {qty}× {wt} {unit}
                  </span>
                ))
              )}
            </div>
            <span className="font-mono text-[11px] text-[#a1a19e]">
              Total: <strong className="text-[#ececea]">{achieved}</strong> {unit}
            </span>
          </div>

          {remainder > 0 && (
            <p className="text-[11px] text-amber-400">
              Closest loadable weight is {achieved} {unit} (off by {remainder}{" "}
              {unit}).
            </p>
          )}

          {onApplyWeight && (
            <button
              type="button"
              onClick={() => {
                onApplyWeight(achieved);
                onOpenChange(false);
              }}
              className="w-full rounded-lg py-2 text-[12px] font-semibold text-[#141414] transition-opacity hover:opacity-90"
              style={{ backgroundColor: "var(--ws-accent)" }}
            >
              Apply {achieved} {unit} to set
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
