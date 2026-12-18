const tails = new Map<string, Promise<void>>();

// Non-reentrant. The queue tracks release signals, never operation results.
export async function withMonitorLock<T>(
  monitorId: string,
  operation: () => Promise<T>,
): Promise<T> {
  const key = monitorId.toLowerCase();
  const previous = tails.get(key);
  let release!: () => void;
  const tail = new Promise<void>((resolve) => {
    release = resolve;
  });
  tails.set(key, tail);

  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (tails.get(key) === tail) tails.delete(key);
  }
}

export function activeMonitorLockCount(): number {
  return tails.size;
}
