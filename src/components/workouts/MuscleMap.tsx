import { inkOf } from "@/lib/utils";
import { useState } from "react";
import { MUSCLE_LABELS } from "@/lib/exercises";
import type { MuscleGroupId, RankInfo } from "@/types/workouts";

interface MuscleMapProps {
  /** Highlight mode: primary muscles get bright color, secondary softer */
  primaryMuscles?: MuscleGroupId[];
  secondaryMuscles?: MuscleGroupId[];
  /** Custom direct color override per muscle (used for Liftoff Ranks heatmap) */
  muscleColors?: Partial<Record<MuscleGroupId, string>>;
  /** Optional rank metadata shown in hover readout */
  muscleRanks?: Partial<Record<MuscleGroupId, RankInfo>>;
  /** Currently selected muscle for filtering/inspection */
  selectedMuscle?: MuscleGroupId | null;
  onSelectMuscle?: (muscle: MuscleGroupId) => void;
  /** Compact height for inline cards vs full size for Ranks view */
  compact?: boolean;
  showLegend?: boolean;
}

const UNTARGETED = "var(--muscle-idle)";
const STROKE_IDLE = "rgb(var(--line-rgb) / 0.09)";

export function MuscleMap({
  primaryMuscles = [],
  secondaryMuscles = [],
  muscleColors,
  muscleRanks,
  selectedMuscle,
  onSelectMuscle,
  compact = false,
  showLegend = true,
}: MuscleMapProps) {
  const [hovered, setHovered] = useState<MuscleGroupId | null>(null);
  const activeInspect = hovered ?? selectedMuscle ?? null;

  function getFill(muscle: MuscleGroupId): string {
    if (muscleColors && muscleColors[muscle]) {
      return muscleColors[muscle]!;
    }
    if (primaryMuscles.includes(muscle)) {
      return "#d4735a";
    }
    if (secondaryMuscles.includes(muscle)) {
      return "rgba(212, 115, 90, 0.42)";
    }
    return UNTARGETED;
  }

  function isLit(muscle: MuscleGroupId): boolean {
    if (muscleColors?.[muscle] && muscleColors[muscle] !== UNTARGETED) return true;
    return primaryMuscles.includes(muscle) || secondaryMuscles.includes(muscle);
  }

  function getMuscleProps(muscle: MuscleGroupId) {
    const fill = getFill(muscle);
    const active = activeInspect === muscle;
    const lit = isLit(muscle);
    return {
      fill,
      stroke: active ? "var(--text-primary)" : STROKE_IDLE,
      strokeWidth: active ? 1.4 : 0.75,
      className: `transition-all duration-200 ${
        onSelectMuscle ? "cursor-pointer" : "cursor-default"
      }`,
      style: lit
        ? {
            filter: active
              ? "brightness(1.25)"
              : primaryMuscles.includes(muscle)
                ? "drop-shadow(0 0 4px rgba(212,115,90,0.45))"
                : undefined,
          }
        : active
          ? { filter: "brightness(1.25)" }
          : undefined,
      onMouseEnter: () => setHovered(muscle),
      onMouseLeave: () => setHovered(null),
      onClick: onSelectMuscle ? () => onSelectMuscle(muscle) : undefined,
    };
  }

  const inspectedRank = activeInspect ? muscleRanks?.[activeInspect] : null;

  return (
    <div className="flex flex-col items-center gap-2.5">
      {/* Hover/selected muscle readout bar */}
      <div className="flex h-6 w-full items-center justify-between px-1 text-[11px]">
        {activeInspect ? (
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: getFill(activeInspect) }}
            />
            <span className="font-medium text-ink">
              {MUSCLE_LABELS[activeInspect]}
            </span>
            {inspectedRank && (
              <span
                className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-medium"
                style={{
                  backgroundColor: inspectedRank.glow,
                  color: inkOf(inspectedRank.color),
                }}
              >
                {inspectedRank.label}
              </span>
            )}
          </div>
        ) : (
          <span className="text-[10px] text-ink-muted">
            {onSelectMuscle ? "Hover or tap a muscle group" : "Anterior · Posterior"}
          </span>
        )}
      </div>

      {/* Dual Anatomical SVG (Front + Back) */}
      <svg
        viewBox="0 0 420 390"
        className={`w-full select-none ${
          compact ? "max-h-[225px]" : "max-h-[340px]"
        }`}
        role="img"
        aria-label="Anatomical front and back muscle map"
      >
        {/* Subtle vertical divider */}
        <line
          x1="210"
          y1="26"
          x2="210"
          y2="365"
          stroke="rgb(var(--line-rgb) / 0.06)"
          strokeDasharray="3 4"
        />

        {/* Labels */}
        <text
          x="105"
          y="18"
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10"
          fontWeight="600"
          letterSpacing="1.6"
        >
          FRONT
        </text>
        <text
          x="315"
          y="18"
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10"
          fontWeight="600"
          letterSpacing="1.6"
        >
          BACK
        </text>

        {/* ================= FRONT SILHOUETTE (center x=105) ================= */}
        <g id="anterior">
          {/* Head & Neck silhouette */}
          <ellipse
            cx="105"
            cy="46"
            rx="16"
            ry="20"
            fill="var(--muscle-rest)"
            stroke={STROKE_IDLE}
            strokeWidth="0.9"
          />
          <rect x="97" y="63" width="16" height="14" rx="4" fill="var(--muscle-rest)" />
          {/* Hands & Feet neutral base */}
          <ellipse cx="44" cy="216" rx="7" ry="10" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="166" cy="216" rx="7" ry="10" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="83" cy="368" rx="9" ry="6" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="127" cy="368" rx="9" ry="6" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />

          {/* Traps (front slope) */}
          <path d="M95,69 L73,82 L94,85 Z" {...getMuscleProps("traps")} />
          <path d="M115,69 L137,82 L116,85 Z" {...getMuscleProps("traps")} />

          {/* Side Delts (outer cap) */}
          <path
            d="M66,85 C56,89 51,100 52,114 C56,112 61,108 64,102 Z"
            {...getMuscleProps("side_delts")}
          />
          <path
            d="M144,85 C154,89 159,100 158,114 C154,112 149,108 146,102 Z"
            {...getMuscleProps("side_delts")}
          />

          {/* Front Delts */}
          <path
            d="M73,83 C66,84 62,92 61,106 C65,109 71,108 75,102 C77,94 76,87 73,83 Z"
            {...getMuscleProps("front_delts")}
          />
          <path
            d="M137,83 C144,84 148,92 149,106 C145,109 139,108 135,102 C133,94 134,87 137,83 Z"
            {...getMuscleProps("front_delts")}
          />

          {/* Pecs (Left & Right sculpted fan) */}
          <path
            d="M103,86 L79,86 C75,92 74,103 77,114 C84,121 96,121 103,118 Z"
            {...getMuscleProps("chest")}
          />
          <path
            d="M107,86 L131,86 C135,92 136,103 133,114 C126,121 114,121 107,118 Z"
            {...getMuscleProps("chest")}
          />

          {/* Lats peek under armpits */}
          <path
            d="M76,118 C72,126 73,142 78,154 L83,136 C81,128 79,122 76,118 Z"
            {...getMuscleProps("lats")}
          />
          <path
            d="M134,118 C138,126 137,142 132,154 L127,136 C129,128 131,122 134,118 Z"
            {...getMuscleProps("lats")}
          />

          {/* Biceps */}
          <path
            d="M64,113 C57,120 53,137 56,154 C60,157 66,154 69,144 C72,131 70,119 64,113 Z"
            {...getMuscleProps("biceps")}
          />
          <path
            d="M146,113 C153,120 157,137 154,154 C150,157 144,154 141,144 C138,131 140,119 146,113 Z"
            {...getMuscleProps("biceps")}
          />

          {/* Forearms */}
          <path
            d="M54,159 C48,170 43,189 41,206 L51,208 C56,193 62,175 64,160 Z"
            {...getMuscleProps("forearms")}
          />
          <path
            d="M156,159 C162,170 167,189 169,206 L159,208 C154,193 148,175 146,160 Z"
            {...getMuscleProps("forearms")}
          />

          {/* Abs (3-tier pairs) */}
          <rect x="92" y="124" width="11.5" height="17" rx="3" {...getMuscleProps("abs")} />
          <rect x="106.5" y="124" width="11.5" height="17" rx="3" {...getMuscleProps("abs")} />
          <rect x="92.5" y="144" width="11" height="17" rx="3" {...getMuscleProps("abs")} />
          <rect x="106.5" y="144" width="11" height="17" rx="3" {...getMuscleProps("abs")} />
          <rect x="93.5" y="164" width="10" height="22" rx="3.5" {...getMuscleProps("abs")} />
          <rect x="106.5" y="164" width="10" height="22" rx="3.5" {...getMuscleProps("abs")} />

          {/* Obliques */}
          <path
            d="M80,141 C77,154 78,171 81,185 C86,184 89,179 90,168 C90,157 87,147 80,141 Z"
            {...getMuscleProps("obliques")}
          />
          <path
            d="M130,141 C133,154 132,171 129,185 C124,184 121,179 120,168 C120,157 123,147 130,141 Z"
            {...getMuscleProps("obliques")}
          />

          {/* Pelvis neutral */}
          <path d="M84,190 L126,190 L122,205 L105,212 L88,205 Z" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.7" />

          {/* Quads (Left & Right sculpted outer sweep + inner teardrop) */}
          <path
            d="M78,200 C69,218 68,252 75,286 C81,289 88,284 91,270 L95,220 C91,210 84,203 78,200 Z"
            {...getMuscleProps("quads")}
          />
          <path
            d="M97,214 L93,276 C97,285 102,282 103,270 C104,248 103,228 97,214 Z"
            {...getMuscleProps("quads")}
          />
          <path
            d="M132,200 C141,218 142,252 135,286 C129,289 122,284 119,270 L115,220 C119,210 126,203 132,200 Z"
            {...getMuscleProps("quads")}
          />
          <path
            d="M113,214 L117,276 C113,285 108,282 107,270 C106,248 107,228 113,214 Z"
            {...getMuscleProps("quads")}
          />

          {/* Knees neutral */}
          <ellipse cx="86" cy="296" rx="10" ry="7" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="124" cy="296" rx="10" ry="7" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />

          {/* Calves (anterior view) */}
          <path
            d="M76,307 C71,322 73,344 79,360 L88,360 C92,342 93,322 89,307 Z"
            {...getMuscleProps("calves")}
          />
          <path
            d="M134,307 C139,322 137,344 131,360 L122,360 C118,342 117,322 121,307 Z"
            {...getMuscleProps("calves")}
          />
        </g>

        {/* ================= BACK SILHOUETTE (center x=315) ================= */}
        <g id="posterior">
          {/* Head & Neck */}
          <ellipse
            cx="315"
            cy="46"
            rx="16"
            ry="20"
            fill="var(--muscle-rest)"
            stroke={STROKE_IDLE}
            strokeWidth="0.9"
          />
          <rect x="307" y="63" width="16" height="14" rx="4" fill="var(--muscle-rest)" />
          {/* Hands & Feet neutral base */}
          <ellipse cx="254" cy="216" rx="7" ry="10" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="376" cy="216" rx="7" ry="10" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="293" cy="368" rx="9" ry="6" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />
          <ellipse cx="337" cy="368" rx="9" ry="6" fill="var(--muscle-rest)" stroke={STROKE_IDLE} strokeWidth="0.6" />

          {/* Traps (full diamond upper back) */}
          <path
            d="M306,68 L286,84 L315,112 L344,84 L324,68 Z"
            {...getMuscleProps("traps")}
          />

          {/* Side Delts */}
          <path
            d="M276,85 C266,89 261,100 262,114 C266,112 271,108 274,102 Z"
            {...getMuscleProps("side_delts")}
          />
          <path
            d="M354,85 C364,89 369,100 368,114 C364,112 359,108 356,102 Z"
            {...getMuscleProps("side_delts")}
          />

          {/* Rear Delts */}
          <path
            d="M284,84 C276,86 271,94 271,107 C277,111 284,109 288,101 C290,94 289,87 284,84 Z"
            {...getMuscleProps("rear_delts")}
          />
          <path
            d="M346,84 C354,86 359,94 359,107 C353,111 346,109 342,101 C340,94 341,87 346,84 Z"
            {...getMuscleProps("rear_delts")}
          />

          {/* Upper / Mid Back (Rhomboids / Infraspinatus) */}
          <path
            d="M291,104 L313,116 L313,144 L290,132 Z"
            {...getMuscleProps("upper_back")}
          />
          <path
            d="M339,104 L317,116 L317,144 L340,132 Z"
            {...getMuscleProps("upper_back")}
          />

          {/* Lats (classic V-taper wings) */}
          <path
            d="M286,114 C280,126 282,148 292,168 L308,148 L290,132 Z"
            {...getMuscleProps("lats")}
          />
          <path
            d="M344,114 C350,126 348,148 338,168 L322,148 L340,132 Z"
            {...getMuscleProps("lats")}
          />

          {/* Lower Back (Erectors) */}
          <path
            d="M303,148 L313,148 L313,186 L296,184 C295,171 298,158 303,148 Z"
            {...getMuscleProps("lower_back")}
          />
          <path
            d="M327,148 L317,148 L317,186 L334,184 C335,171 332,158 327,148 Z"
            {...getMuscleProps("lower_back")}
          />

          {/* Triceps (horseshoe back arm) */}
          <path
            d="M273,113 C266,120 262,138 266,155 C271,158 277,155 280,145 C282,131 280,119 273,113 Z"
            {...getMuscleProps("triceps")}
          />
          <path
            d="M357,113 C364,120 368,138 364,155 C359,158 353,155 350,145 C348,131 350,119 357,113 Z"
            {...getMuscleProps("triceps")}
          />

          {/* Forearms (posterior) */}
          <path
            d="M264,159 C258,170 253,189 251,206 L261,208 C266,193 272,175 274,160 Z"
            {...getMuscleProps("forearms")}
          />
          <path
            d="M366,159 C372,170 377,189 379,206 L369,208 C364,193 358,175 356,160 Z"
            {...getMuscleProps("forearms")}
          />

          {/* Glutes */}
          <path
            d="M291,188 L313,188 L313,222 C300,226 287,219 285,205 C284,197 287,191 291,188 Z"
            {...getMuscleProps("glutes")}
          />
          <path
            d="M339,188 L317,188 L317,222 C330,226 343,219 345,205 C346,197 343,191 339,188 Z"
            {...getMuscleProps("glutes")}
          />

          {/* Hamstrings */}
          <path
            d="M286,221 C281,240 282,268 288,290 L306,290 C311,268 312,244 309,224 Z"
            {...getMuscleProps("hamstrings")}
          />
          <path
            d="M344,221 C349,240 348,268 342,290 L324,290 C319,268 318,244 321,224 Z"
            {...getMuscleProps("hamstrings")}
          />

          {/* Calves (gastrocnemius diamond posterior) */}
          <path
            d="M286,301 C280,316 282,336 289,360 L298,360 C303,338 304,316 299,301 Z"
            {...getMuscleProps("calves")}
          />
          <path
            d="M344,301 C350,316 348,336 341,360 L332,360 C327,338 326,316 331,301 Z"
            {...getMuscleProps("calves")}
          />
        </g>
      </svg>

      {/* Legend */}
      {showLegend && !muscleColors && (
        <div className="flex items-center gap-4 text-[10px] text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-[#d4735a]" />
            Primary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: "rgba(212,115,90,0.42)" }}
            />
            Secondary
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-raised ring-1 ring-line/15" />
            Rest
          </span>
        </div>
      )}
    </div>
  );
}
