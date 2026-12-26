import { useState } from "react";
import { Calculator } from "lucide-react";
import { FIELD, LABEL } from "@/components/trip/formStyles";
import { neededOnFinal } from "@/lib/hub";
import { Panel } from "./parts";

const read = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : NaN);

export function FinalGrade() {
  const [current, setCurrent] = useState("");
  const [weight, setWeight] = useState("");
  const [goal, setGoal] = useState("90");
  const values = [read(current), read(weight), read(goal)];
  const needed = values.every(Number.isFinite) ? neededOnFinal(values[0], values[1], values[2]) : null;
  const rounded = needed === null ? 0 : Math.ceil(needed * 10) / 10;

  const field = (id: string, label: string, value: string, set: (v: string) => void, hint: string) => (
    <div>
      <label htmlFor={id} className={LABEL}>{label}</label>
      <input id={id} value={value} onChange={(e) => set(e.target.value)} inputMode="decimal" placeholder={hint} className={FIELD} />
    </div>
  );

  return (
    <Panel icon={Calculator} title="What do I need on the final?">
      <div className="grid grid-cols-3 gap-2">
        {field("grade-now", "Grade now %", current, setCurrent, "87")}
        {field("grade-weight", "Final counts %", weight, setWeight, "20")}
        {field("grade-goal", "Goal %", goal, setGoal, "90")}
      </div>
      <p role="status" className="mt-3 min-h-9 text-[13px] text-ink-soft">
        {needed === null ? (
          "Fill in all three to see it."
        ) : needed <= 0 ? (
          "You’ve already got it, whatever happens on the final."
        ) : (
          <>
            You need <span className="text-[22px] font-semibold tracking-tight text-ink">{rounded}%</span>
            {rounded > 100 && ", so only with extra credit"}
          </>
        )}
      </p>
    </Panel>
  );
}
