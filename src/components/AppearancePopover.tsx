import { Palette, Swords, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ACCENT_PRESETS } from "@/config/widgets";
import type {
  AccentPresetId,
  GridDensity,
  SurfaceStyle,
} from "@/types/workstation";

const SURFACES: { id: SurfaceStyle; label: string; swatch: string }[] = [
  { id: "light", label: "Light", swatch: "#f5f5f4" },
  { id: "charcoal", label: "Charcoal", swatch: "#141414" },
  { id: "obsidian", label: "Obsidian", swatch: "#0b0b0d" },
  { id: "violet", label: "Black & purple", swatch: "linear-gradient(135deg, #0a0710 50%, #a274ff 50%)" },
  {
    id: "system",
    label: "Match device",
    swatch: "linear-gradient(135deg, #f5f5f4 50%, #141414 50%)",
  },
];

interface AppearancePopoverProps {
  accentPreset: AccentPresetId;
  density: GridDensity;
  surface: SurfaceStyle;
  soundEnabled: boolean;
  rpgOn: boolean;
  onToggleRpg: () => void;
  onSetAccentPreset: (next: AccentPresetId) => void;
  onSetDensity: (next: GridDensity) => void;
  onSetSurface: (next: SurfaceStyle) => void;
  onToggleSound: () => void;
}

export function AppearancePopover({
  accentPreset,
  density,
  surface,
  soundEnabled,
  rpgOn,
  onToggleRpg,
  onSetAccentPreset,
  onSetDensity,
  onSetSurface,
  onToggleSound,
}: AppearancePopoverProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label="Appearance and feel settings"
          title="Appearance & feel"
          className="h-8 w-8 rounded-full border-line/[0.1] bg-canvas/60 text-ink-soft backdrop-blur-md hover:bg-raised hover:text-ink"
        >
          <Palette className="h-3.5 w-3.5" />
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-72 border-line/[0.1] bg-sidebar p-4 text-ink shadow-[0_18px_48px_rgb(0_0_0/calc(0.55*var(--shadow-k)))]"
      >
        <div className="space-y-3.5">
          <div>
            <div className="text-[12px] font-semibold tracking-tight text-ink">
              Appearance &amp; Feel
            </div>
            <p className="text-[11px] text-ink-muted">
              Saved on this device.
            </p>
          </div>

          <Separator className="bg-line/[0.08]" />

          {/* Accent Picker */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              Accent Color
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ACCENT_PRESETS.map((preset) => {
                const active = accentPreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSetAccentPreset(preset.id)}
                    title={preset.label}
                    aria-label={`${preset.label} accent`}
                    aria-pressed={active}
                    className={`flex h-7 items-center gap-1.5 rounded-full border px-2 text-[11px] transition-colors ${
                      active
                        ? "border-line/30 bg-line/[0.1] text-ink"
                        : "border-line/[0.08] bg-card text-ink-soft hover:border-line/[0.18]"
                    }`}
                  >
                    {preset.hex ? (
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: preset.hex }}
                      />
                    ) : (
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          background:
                            "conic-gradient(#d99b43, #5fa8c9, #62b587, #a98fd1, #d99b43)",
                        }}
                      />
                    )}
                    {preset.id === "auto" && <span>Auto</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Surface Tone */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              Theme
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {SURFACES.map(({ id: item, label, swatch }) => {
                const active = surface === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onSetSurface(item)}
                    aria-pressed={active}
                    className={`flex items-center justify-center gap-2 rounded-lg border py-1.5 text-[11px] font-medium transition-colors ${
                      active
                        ? "border-line/25 bg-line/[0.09] text-ink"
                        : "border-line/[0.08] bg-card text-ink-soft hover:text-ink"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-sm border border-line/20"
                      style={{ background: swatch }}
                    />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Layout Density */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium tracking-wider text-ink-muted uppercase">
              Spacing on Home
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(["cozy", "compact"] as const).map((item) => {
                const active = density === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => onSetDensity(item)}
                    aria-pressed={active}
                    className={`rounded-lg border py-1.5 text-[11px] font-medium capitalize transition-colors ${
                      active
                        ? "border-line/25 bg-line/[0.09] text-ink"
                        : "border-line/[0.08] bg-card text-ink-soft hover:text-ink"
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <Separator className="bg-line/[0.08]" />

          {/* Tactile UI Sound Switch */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] text-ink">
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5 text-[var(--ws-accent)]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-ink-muted" />
              )}
              <span>UI sound ticks</span>
            </div>
            <Switch
              checked={soundEnabled}
              onCheckedChange={onToggleSound}
              aria-label="Toggle UI sound ticks"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[12px] text-ink">
              <Swords className={`h-3.5 w-3.5 ${rpgOn ? "text-[var(--ws-accent)]" : "text-ink-muted"}`} />
              <span>Life RPG: levels and quests</span>
            </div>
            <Switch checked={rpgOn} onCheckedChange={onToggleRpg} aria-label="Life RPG" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
