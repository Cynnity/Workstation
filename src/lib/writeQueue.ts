type WriteTask = () => Promise<void>;

interface FileQueue {
  pending: WriteTask | null;
  done: Promise<void>;
}

const queues = new Map<string, FileQueue>();

async function drain(path: string, queue: FileQueue): Promise<void> {
  let failure: unknown = null;
  while (queue.pending) {
    const task = queue.pending;
    queue.pending = null;
    try {
      await task();
      failure = null;
    } catch (err) {
      failure = err;
    }
  }
  queues.delete(path);
  if (failure) throw failure;
}

/**
 * Runs writes to one path strictly one at a time, keeping only the newest
 * waiting write. Stops a slow older save from landing on top of a newer one,
 * and collapses per-keystroke saves into a few disk writes.
 */
export function writeLatest(path: string, task: WriteTask): Promise<void> {
  const active = queues.get(path);
  if (active) {
    active.pending = task;
    return active.done;
  }
  const queue: FileQueue = { pending: task, done: Promise.resolve() };
  queues.set(path, queue);
  queue.done = drain(path, queue);
  return queue.done;
}
