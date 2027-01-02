import { Angry, Frown, Laugh, Meh, Smile } from "lucide-react";
import type { Moods } from "@/hooks/useMoods";
import type { Mood } from "@/types/life";

const FACES: { mood: Mood; label: string; icon: typeof Smile }[] = [
  { mood: 1, label: "Bad", icon: Angry },
  { mood: 2, label: "Low", icon: Frown },
  { mood: 3, label: "Okay", icon: Meh },
  { mood: 4, label: "Good", icon: Smile },
  { mood: 5, label: "Great", icon: Laugh },
];

/** How the day was, in one tap. */
export function MoodRow({ moods, today }: { moods: Moods; today: string }) {
  const picked = moods.days.find((d) => d.id === today)?.mood;
  return (
    <div role="group" aria-label="How today is going" className="grid grid-cols-5 gap-1">
      {FACES.map(({ mood, label, icon: Icon }) => (
        <button
          key={mood}
          type="button"
          aria-pressed={picked === mood}
          onClick={() => moods.pick(today, mood)}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl text-[12px] transition-colors ${
            picked === mood ? "bg-[var(--ws-accent-soft)] font-medium text-ink" : "text-ink-soft hover:bg-line/[0.05] hover:text-ink"
          }`}
        >
          <Icon aria-hidden className={`h-6 w-6 ${picked === mood ? "text-[var(--ws-accent)]" : ""}`} />
          {label}
        </button>
      ))}
    </div>
  );
}
