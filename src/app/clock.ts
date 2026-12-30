/** Time since the round began. Counts time spent asleep or in another app. */
export function createClock(startedAt: number) {
  const origin = performance.now() - (Date.now() - startedAt);
  let asleep = 0, hiddenWall = 0, hiddenPerf = 0;
  const onChange = () => {
    if (document.hidden) { hiddenWall = Date.now(); hiddenPerf = performance.now(); }
    else if (hiddenWall) {
      asleep += Math.max(0, Date.now() - hiddenWall - (performance.now() - hiddenPerf));
      hiddenWall = 0;
    }
  };
  document.addEventListener('visibilitychange', onChange);
  return {
    elapsed: () => performance.now() - origin + asleep,
    stop: () => document.removeEventListener('visibilitychange', onChange),
  };
}
