export function exchangeQueue(run: () => Promise<void>, pending: () => boolean) {
  let stopped = false;
  let busy = false;
  let requested = false;
  let timer: ReturnType<typeof setTimeout>;
  async function tick() {
    if (stopped) return;
    busy = true;
    requested = false;
    try {
      await run();
    } finally {
      busy = false;
      if (!stopped) timer = setTimeout(tick, requested ? 0 : pending() ? 1200 : 3000);
    }
  }
  return {
    start: tick,
    request() {
      requested = true;
      if (!busy) {
        clearTimeout(timer);
        timer = setTimeout(tick, 60);
      }
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
