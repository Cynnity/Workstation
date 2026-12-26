type Json = unknown;
type JsonObject = Record<string, Json>;
interface WithId extends JsonObject {
  id: string;
}

function isObject(value: Json): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIdList(value: Json): value is WithId[] {
  return (
    Array.isArray(value) &&
    value.every((v) => isObject(v) && typeof v.id === "string")
  );
}

export function isEqual(a: Json, b: Json): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v, i) => isEqual(v, b[i]));
  }
  if (isObject(a) && isObject(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => isEqual(a[k], b[k]));
  }
  return false;
}

/** Edit time stamped on files and planner items, used only to break ties. */
function editedAt(value: Json): number | null {
  return isObject(value) && typeof value.updatedAt === "number"
    ? value.updatedAt
    : null;
}

function mergeIdLists(
  base: WithId[],
  local: WithId[],
  remote: WithId[],
  localWins: boolean,
): WithId[] {
  const baseById = new Map(base.map((v) => [v.id, v]));
  const localById = new Map(local.map((v) => [v.id, v]));
  const remoteById = new Map(remote.map((v) => [v.id, v]));

  const kept = new Map<string, WithId>();
  for (const id of new Set([...localById.keys(), ...remoteById.keys()])) {
    const merged = mergeJson(
      baseById.get(id),
      localById.get(id),
      remoteById.get(id),
      localWins,
    );
    if (merged !== undefined) kept.set(id, merged as WithId);
  }

  // Follow the side that reordered the list; slot the other side's items in
  // after the neighbour they had there.
  const order = (list: WithId[]) => list.map((v) => v.id);
  const common = (ids: string[], other: Map<string, WithId>) =>
    ids.filter((id) => other.has(id));
  const localMoved = !isEqual(
    common(order(local), baseById),
    common(order(base), localById),
  );
  const remoteMoved = !isEqual(
    common(order(remote), baseById),
    common(order(base), remoteById),
  );
  const localLeads = localMoved === remoteMoved ? localWins : localMoved;
  const [lead, follow] = localLeads ? [local, remote] : [remote, local];

  const ids = order(lead).filter((id) => kept.has(id));
  const placed = new Set(ids);
  order(follow).forEach((id, i, all) => {
    if (placed.has(id) || !kept.has(id)) return;
    const previous = all.slice(0, i).reverse().find((p) => placed.has(p));
    ids.splice(previous ? ids.indexOf(previous) + 1 : 0, 0, id);
    placed.add(id);
  });
  return ids.map((id) => kept.get(id)!);
}

/**
 * Three-way merge. `base` is what both sides last agreed on, so a value that
 * only one side changed (or removed) takes that side's version. Lists of
 * `{ id }` objects merge item by item. An edit beats a delete, and when both
 * sides changed the same value the more recently edited one wins.
 */
export function mergeJson(
  base: Json,
  local: Json,
  remote: Json,
  localWins = true,
): Json {
  if (isEqual(local, remote)) return local;
  if (isEqual(base, local)) return remote;
  if (isEqual(base, remote)) return local;
  if (local === undefined) return remote;
  if (remote === undefined) return local;

  const localTime = editedAt(local);
  const remoteTime = editedAt(remote);
  const preferLocal =
    localTime !== null && remoteTime !== null && localTime !== remoteTime
      ? localTime > remoteTime
      : localWins;

  if (isIdList(local) && isIdList(remote)) {
    return mergeIdLists(isIdList(base) ? base : [], local, remote, preferLocal);
  }
  if (isObject(local) && isObject(remote)) {
    const from = isObject(base) ? base : {};
    const merged: JsonObject = {};
    for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const value =
        key === "updatedAt" && localTime !== null && remoteTime !== null
          ? Math.max(localTime, remoteTime)
          : mergeJson(from[key], local[key], remote[key], preferLocal);
      if (value !== undefined) merged[key] = value;
    }
    return merged;
  }
  return preferLocal ? local : remote;
}

/** Note bodies can't be merged safely word by word, so both versions are kept. */
export function mergeText(
  path: string,
  base: string | null,
  local: string,
  remote: string,
): string {
  if (local === remote || remote === base) return local;
  if (local === base) return remote;
  if (local.includes(remote)) return local;
  if (remote.includes(local)) return remote;
  // Daily reflections are edited in a one-line field
  if (path.startsWith("pages/daily-")) return `${local} / ${remote}`;
  return `${local}\n\n---\n\n**Also edited on another device:**\n\n${remote}`;
}

export function serializeJson(value: Json): string {
  return JSON.stringify(value, null, 2);
}

/** Merges two versions of any synced file. Throws if they can't be combined. */
export function mergeFile(
  path: string,
  base: string | null,
  local: string,
  remote: string,
): string {
  if (!path.endsWith(".json")) return mergeText(path, base, local, remote);
  const localData = JSON.parse(local) as Json;
  const remoteData = JSON.parse(remote) as Json;
  if (
    !isObject(remoteData) ||
    !isObject(localData) ||
    remoteData.version !== localData.version
  ) {
    throw new Error("was saved by a different version of the app");
  }
  return serializeJson(
    mergeJson(base === null ? undefined : JSON.parse(base), localData, remoteData),
  );
}
