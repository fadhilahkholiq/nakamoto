const MAX_CONCURRENT_COVERS = 6;

interface PendingJob {
  token: symbol;
  priority: number;
  onGrant: () => void;
}

const activeTokens = new Set<symbol>();
const pendingQueue: PendingJob[] = [];

function drainQueue(): void {
  while (activeTokens.size < MAX_CONCURRENT_COVERS && pendingQueue.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < pendingQueue.length; i += 1) {
      if ((pendingQueue[i]?.priority ?? 0) > (pendingQueue[bestIdx]?.priority ?? 0)) {
        bestIdx = i;
      }
    }
    const [next] = pendingQueue.splice(bestIdx, 1);
    if (!next) {
      break;
    }
    activeTokens.add(next.token);
    next.onGrant();
  }
}

/**
 * Limits concurrent external cover image requests so Open Library and
 * Internet Archive cover redirects are not dropped during initial grid loads.
 * Returns a cleanup/release function that must be called when the load settles or unmounts.
 */
export function enqueueCoverLoad(priority: number, onGrant: () => void): () => void {
  const token = Symbol('cover-job');
  let released = false;

  if (activeTokens.size < MAX_CONCURRENT_COVERS) {
    activeTokens.add(token);
    onGrant();
  } else {
    pendingQueue.push({ token, priority, onGrant });
  }

  return () => {
    if (released) {
      return;
    }
    released = true;
    activeTokens.delete(token);
    const pendingIdx = pendingQueue.findIndex((job) => job.token === token);
    if (pendingIdx !== -1) {
      pendingQueue.splice(pendingIdx, 1);
    }
    drainQueue();
  };
}
