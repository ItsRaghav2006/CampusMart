// One outstanding task per timer. Shutdown waits for any acquired work to finish.
function scheduleTask(task, interval, onFailure, immediate = true) {
  let active;
  let closing = false;
  function tick() {
    if (active || closing) return;
    active = Promise.resolve().then(task).catch(onFailure).finally(() => { active = undefined; });
  }
  const timer = setInterval(tick, interval);
  timer.unref();
  if (immediate) tick();
  return async () => { closing = true; clearInterval(timer); await active; };
}
module.exports = { scheduleTask };
