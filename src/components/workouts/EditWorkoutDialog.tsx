import { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { NumberInput } from "@/components/NumberInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { makeId } from "@/lib/id";
import type { WorkoutEdit } from "@/lib/workoutStats";
import type {
  CompletedWorkout,
  ExerciseDef,
  WorkoutSet,
} from "@/types/workouts";

const FIELD =
  "w-full min-w-0 rounded-md border border-white/[0.09] bg-canvas px-2.5 py-1.5 text-[13px] text-[#ececea] focus:border-white/[0.25] focus:outline-none";
const LABEL = "mb-1 block text-[11px] font-medium text-[#a1a19e]";

interface EditWorkoutDialogProps {
  workout: CompletedWorkout | null;
  exerciseMap: Map<string, ExerciseDef>;
  onClose: () => void;
  onSave: (id: string, edit: WorkoutEdit) => void;
}

export function EditWorkoutDialog({
  workout,
  exerciseMap,
  onClose,
  onSave,
}: EditWorkoutDialogProps) {
  return (
    <Dialog open={workout !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto border-white/[0.1] bg-sidebar text-[#ececea] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit workout</DialogTitle>
          <DialogDescription className="text-[#a1a19e]">
            Totals, records and ranks update to match.
          </DialogDescription>
        </DialogHeader>
        {workout && (
          <WorkoutForm
            key={workout.id}
            workout={workout}
            exerciseMap={exerciseMap}
            onCancel={onClose}
            onSave={(edit) => {
              onSave(workout.id, edit);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function WorkoutForm({
  workout,
  exerciseMap,
  onCancel,
  onSave,
}: {
  workout: CompletedWorkout;
  exerciseMap: Map<string, ExerciseDef>;
  onCancel: () => void;
  onSave: (edit: WorkoutEdit) => void;
}) {
  const [name, setName] = useState(workout.name);
  const [date, setDate] = useState(workout.date);
  const [minutes, setMinutes] = useState(
    Math.round(workout.durationSeconds / 60),
  );
  const [exercises, setExercises] = useState(workout.exercises);

  function editSets(
    instanceId: string,
    edit: (sets: WorkoutSet[]) => WorkoutSet[],
  ) {
    setExercises((prev) =>
      prev.map((ex) =>
        ex.id === instanceId ? { ...ex, sets: edit(ex.sets) } : ex,
      ),
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const sameMinutes =
          minutes === Math.round(workout.durationSeconds / 60);
        onSave({
          name,
          date,
          // Keeps the exact seconds unless the length was changed
          durationSeconds: sameMinutes
            ? workout.durationSeconds
            : minutes * 60,
          exercises,
        });
      }}
    >
      <label className="block">
        <span className={LABEL}>Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={FIELD}
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block min-w-0">
          <span className={LABEL}>Date</span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Minutes</span>
          <NumberInput
            integer
            value={minutes}
            onValueChange={setMinutes}
            className={FIELD}
          />
        </label>
      </div>

      {exercises.map((ex) => {
        const label = exerciseMap.get(ex.exerciseId)?.name ?? "Exercise";
        return (
          <fieldset
            key={ex.id}
            className="rounded-xl border border-white/[0.08] p-3"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="truncate text-[13px] font-semibold">{label}</h3>
              <button
                type="button"
                onClick={() =>
                  setExercises((prev) => prev.filter((x) => x.id !== ex.id))
                }
                aria-label={`Remove ${label}`}
                className="rounded p-1.5 text-ink-muted hover:bg-red-500/15 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {ex.sets.map((set, idx) => (
                <div
                  key={set.id}
                  className="grid grid-cols-[1.25rem_minmax(0,1fr)_auto_minmax(0,1fr)_auto_1.75rem] items-center gap-1.5 text-[11px] text-ink-muted"
                >
                  <span className="font-mono">{idx + 1}</span>
                  <NumberInput
                    step="2.5"
                    value={set.weight}
                    onValueChange={(weight) =>
                      editSets(ex.id, (sets) =>
                        sets.map((s) =>
                          s.id === set.id ? { ...s, weight } : s,
                        ),
                      )
                    }
                    aria-label={`${label}, set ${idx + 1} weight`}
                    className={FIELD}
                  />
                  <span>{workout.unit} ×</span>
                  <NumberInput
                    integer
                    value={set.reps}
                    onValueChange={(reps) =>
                      editSets(ex.id, (sets) =>
                        sets.map((s) => (s.id === set.id ? { ...s, reps } : s)),
                      )
                    }
                    aria-label={`${label}, set ${idx + 1} reps`}
                    className={FIELD}
                  />
                  <span>reps</span>
                  <button
                    type="button"
                    onClick={() =>
                      editSets(ex.id, (sets) =>
                        sets.filter((s) => s.id !== set.id),
                      )
                    }
                    aria-label={`${label}, delete set ${idx + 1}`}
                    className="flex h-8 items-center justify-center rounded hover:bg-red-500/15 hover:text-red-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() =>
                editSets(ex.id, (sets) => {
                  const last = sets[sets.length - 1];
                  return [
                    ...sets,
                    {
                      id: makeId("set"),
                      weight: last?.weight ?? 0,
                      reps: last?.reps ?? 8,
                      completed: true,
                    },
                  ];
                })
              }
              className="mt-2 inline-flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#a1a19e] hover:bg-white/[0.07] hover:text-[#ececea]"
            >
              <Plus className="h-3 w-3" />
              Add set
            </button>
          </fieldset>
        );
      })}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          className="border-transparent text-[#141414]"
          style={{ backgroundColor: "var(--ws-accent)" }}
        >
          Save workout
        </Button>
      </div>
    </form>
  );
}
