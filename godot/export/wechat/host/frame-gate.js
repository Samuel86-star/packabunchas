'use strict';

const ACTIVE_TAIL_MS = 300;
const IDLE_RATES = { ambient: 30, still: 0, breathing: 15, clock: 1 };

function createFrameGate({ request, timeout = setTimeout, cancel = clearTimeout, now, sample, onSleep }) {
  let pending = null;
  let timer = null;
  let requested = false;
  let last = -Infinity;
  let awakeUntil = -Infinity;
  let page = 'ambient';
  let busy = true;
  let down = false;
  let hidden = false;
  let wakePending = true;
  let sleeping = false;
  let inFrame = false;

  function rate(at) {
    return busy || down || at < awakeUntil ? 60 : IDLE_RATES[page];
  }
  function markSleeping() {
    if (sleeping) return;
    sleeping = true;
    onSleep?.();
  }
  function timerDelay(at, hz) {
    return last + 1000 / hz - at - 7;
  }
  function tooEarly(at, hz) {
    return at - last < 1000 / hz - 5;
  }
  function schedule() {
    if (hidden || !pending || requested || timer !== null) return;
    const at = now();
    const hz = rate(at);
    if (hz === 0) {
      // Keep the outstanding engine callback, but do not poll a static page.
      // A wake flag guarantees the initial paint and one frame after each wake.
      if (wakePending) requestFrame();
      else markSleeping();
      return;
    }
    // Drive >=24 Hz via native rAF skipping so OS setTimeout jitter never slips 30 fps to 20/12 fps.
    if (hz >= 24) {
      requestFrame();
      return;
    }
    const delay = timerDelay(at, hz);
    if (delay > 0) {
      if (!inFrame) markSleeping();
      timer = timeout(() => {
        timer = null;
        requestFrame();
      }, delay);
    } else {
      requestFrame();
    }
  }
  function requestFrame() {
    if (requested || hidden || !pending) return;
    requested = true;
    request(timestamp => {
      requested = false;
      if (hidden || !pending) return;
      const started = now();
      const hz = rate(started);
      if (hz === 0 && !wakePending) {
        markSleeping();
        return;
      }
      if (hz > 0 && tooEarly(started, hz)) {
        // A paced rAF skip ends the active interval only if 60 Hz would have run.
        if (hz < 60 && !tooEarly(started, 60)) markSleeping();
        schedule();
        return;
      }
      const callback = pending;
      pending = null;
      wakePending = false;
      last = started;
      inFrame = true;
      try { sample(callback, timestamp, hz === 60); } finally { inFrame = false; }
      // The callback can arm, cancel or outlast a timer before yielding.
      if (hz === 60 && timer !== null && timerDelay(now(), IDLE_RATES[page]) > 0) markSleeping();
      schedule();
    });
  }
  function reconsider() {
    if (timer !== null) cancel(timer);
    timer = null;
    schedule();
  }
  function wake() {
    sleeping = false;
    wakePending = true;
    reconsider();
  }
  return {
    wake,
    request(callback) {
      // The Emscripten main-loop owns one outstanding callback.
      pending = callback;
      schedule();
    },
    setActivity(nextPage, nextBusy) {
      if (page === nextPage && busy === nextBusy) return;
      page = nextPage;
      busy = nextBusy;
      wake();
    },
    touch(event, count) {
      if (event !== 'touch_cancel') awakeUntil = now() + ACTIVE_TAIL_MS;
      down = event !== 'touch_cancel' && count > 0;
      wake();
    },
    setHidden(value) {
      hidden = value;
      if (hidden) down = false;
      else awakeUntil = now() + ACTIVE_TAIL_MS;
      wake();
    },
  };
}

module.exports = { createFrameGate };
