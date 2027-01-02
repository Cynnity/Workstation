import { useState } from "react";
import { FIELD, LABEL } from "@/components/formStyles";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Flashcards } from "@/hooks/useFlashcards";
import { useTodayKey } from "@/hooks/useNow";
import { examDate, examPlan } from "@/lib/flashcardReview";
import { upcomingSchoolwork } from "@/lib/taskIcs";
import { formatDay, shortDate } from "@/lib/when";
import type { Exam, FlashcardSet } from "@/types/flashcards";
import type { WorkspaceItem } from "@/types/records";
import { count } from "./parts";

export function ExamDialog({
  flashcards,
  set,
  tasks,
  onClose,
}: {
  flashcards: Flashcards;
  set: FlashcardSet;
  tasks: WorkspaceItem[];
  onClose: () => void;
}) {
  const today = useTodayKey();
  const upcoming = upcomingSchoolwork(tasks, today);
  const current = examDate(set, tasks);
  const ahead = current !== undefined && current >= today;
  const [taskId, setTaskId] = useState(
    ahead && upcoming.some((t) => t.id === set.exam?.taskId) ? set.exam!.taskId! : "",
  );
  const [date, setDate] = useState(ahead ? current : "");
  const day = taskId ? (upcoming.find((t) => t.id === taskId)?.date ?? "") : date;
  // A plan that is only moved keeps what was already covered
  const exam: Exam = { date: day, from: ahead ? set.exam!.from : today, ...(taskId && { taskId }) };
  const plan = day && day >= today ? examPlan({ ...set, exam }, flashcards.progress, tasks, today) : null;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Study for an exam</DialogTitle>
          <DialogDescription className="text-ink-soft">
            Your cards are spread over the days you have left, and come back before the exam.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!plan) return;
            flashcards.updateSet(set.id, { exam, reviewOff: undefined });
            onClose();
          }}
        >
          {upcoming.length > 0 && (
            <label className="block">
              <span className={LABEL}>From Canvas or your Planner</span>
              <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className={FIELD}>
                <option value="">Choose a date myself</option>
                {upcoming.map((t) => (
                  <option key={t.id} value={t.id}>
                    {shortDate(t.date)}: {t.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {!taskId && (
            <label className="block">
              <span className={LABEL}>Date of the exam</span>
              <input type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} />
            </label>
          )}
          <p role="status" className="min-h-10 text-[13px] leading-relaxed text-ink-soft">
            {plan &&
              (plan.toCover === 0
                ? "You’ve been through every card. They come back once more before the exam."
                : plan.daysLeft === 0
                  ? `The exam is today, so all ${count(plan.toCover, "card")} come up now.`
                  : `${count(plan.perDay, "new card")} a day. You’ll have seen them all ${
                      plan.doneBy === today ? "today" : `by ${formatDay(plan.doneBy, today)}`
                    }. The exam is ${plan.daysLeft === 1 ? "tomorrow" : `in ${plan.daysLeft} days`}.`)}
            {taskId && plan && " If Canvas moves the date, the plan moves with it."}
          </p>
          <div className="flex items-center gap-2">
            {set.exam && (
              <Button
                type="button"
                variant="ghost"
                className="text-danger"
                onClick={() => {
                  flashcards.updateSet(set.id, { exam: undefined });
                  onClose();
                }}
              >
                Remove
              </Button>
            )}
            <Button type="button" variant="ghost" className="ml-auto" onClick={onClose}>Cancel</Button>
            <Button variant="accent" type="submit" disabled={!plan}>Save</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
