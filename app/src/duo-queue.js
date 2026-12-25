// Wachtrij voor lokale AI-aanroepen in Duo-sessies (#406).
// Standaard loopt er hoogstens één lokale (Ollama) aanroep tegelijk, zodat de pc niet vastloopt.
// Cloud-AI's en CLI-tools lopen direct parallel buiten de lokale wachtrij om.
import { isLocal } from "./duo-session.js";

/**
 * Maakt een FIFO-wachtrij voor lokale modellen.
 * `cancel(duoId)` haalt een wachtende sessie direct uit de rij zonder de AI aan te roepen.
 */
export function createLocalQueue({ maxConcurrent = 1 } = {}) {
  const limit = Math.max(1, Math.floor(Number(maxConcurrent) || 1));
  let active = 0;
  const pending = [];

  const makeRelease = () => {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      active = Math.max(0, active - 1);
      pump();
    };
  };

  function pump() {
    while (active < limit && pending.length > 0) {
      const next = pending.shift();
      active += 1;
      next.resolve({ cancelled: false, release: makeRelease() });
    }
  }

  function acquire(duoId, { onWait } = {}) {
    if (active < limit && pending.length === 0) {
      active += 1;
      return Promise.resolve({ cancelled: false, release: makeRelease() });
    }
    onWait?.();
    return new Promise(resolve => {
      pending.push({ duoId, resolve });
    });
  }

  function cancel(duoId) {
    let removed = false;
    for (let i = pending.length - 1; i >= 0; i -= 1) {
      if (pending[i].duoId === duoId) {
        const [entry] = pending.splice(i, 1);
        entry.resolve({ cancelled: true, release: () => {} });
        removed = true;
      }
    }
    return removed;
  }

  async function run(duoId, member, fn, { onWait, onStart, shouldStop } = {}) {
    if (!isLocal(member)) {
      if (shouldStop?.()) return { cancelled: true, value: undefined };
      onStart?.();
      return { cancelled: false, value: await fn() };
    }
    const slot = await acquire(duoId, { onWait });
    if (slot.cancelled) return { cancelled: true, value: undefined };
    try {
      if (shouldStop?.()) return { cancelled: true, value: undefined };
      onStart?.();
      return { cancelled: false, value: await fn() };
    } finally {
      slot.release();
    }
  }

  return {
    acquire,
    cancel,
    run,
    activeCount: () => active,
    pendingCount: () => pending.length,
    waitingIds: () => pending.map(p => p.duoId),
    position: duoId => {
      const idx = pending.findIndex(p => p.duoId === duoId);
      return idx >= 0 ? idx + 1 : 0;
    },
  };
}
