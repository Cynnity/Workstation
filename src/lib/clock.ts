/** Whole seconds left until a deadline, or 0 without one. */
export function secondsUntil(deadline: number | null, now = Date.now()): number {
  if (deadline === null) return 0;
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

/** How long a workout has been going, pauses left out. */
export function elapsedAt(
  session: { elapsedSeconds: number; runningSince: number | null },
  now = Date.now(),
): number {
  if (session.runningSince === null) return session.elapsedSeconds;
  return session.elapsedSeconds + Math.max(0, Math.floor((now - session.runningSince) / 1000));
}
