export interface TimestampedRecord {
  id: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface MergeResult<T extends TimestampedRecord> {
  merged: T[];
  localChanged: boolean;
  remoteChanged: boolean;
}

function parseTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * Merges local and remote collections by record `id`, choosing the record with
 * the newer `updatedAt` timestamp (respecting `deletedAt` tombstones).
 */
export function mergeRecordsByTimestamp<T extends TimestampedRecord>(
  local: readonly T[],
  remote: readonly T[]
): MergeResult<T> {
  const localMap = new Map<string, T>();
  for (const record of local) {
    localMap.set(record.id, record);
  }

  const remoteMap = new Map<string, T>();
  for (const record of remote) {
    remoteMap.set(record.id, record);
  }

  const allIds = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const merged: T[] = [];
  let localChanged = false;
  let remoteChanged = false;

  for (const id of allIds) {
    const loc = localMap.get(id);
    const rem = remoteMap.get(id);

    if (loc && !rem) {
      merged.push(loc);
      remoteChanged = true;
      continue;
    }

    if (!loc && rem) {
      merged.push(rem);
      localChanged = true;
      continue;
    }

    if (loc && rem) {
      const locTs = parseTimestamp(loc.updatedAt);
      const remTs = parseTimestamp(rem.updatedAt);

      if (remTs > locTs) {
        merged.push(rem);
        localChanged = true;
      } else if (locTs > remTs) {
        merged.push(loc);
        remoteChanged = true;
      } else {
        // Tie-breaker: preserve deletedAt tombstone if either side deleted it at identical timestamp
        if (rem.deletedAt && !loc.deletedAt) {
          merged.push(rem);
          localChanged = true;
        } else {
          merged.push(loc);
        }
      }
    }
  }

  return { merged, localChanged, remoteChanged };
}
