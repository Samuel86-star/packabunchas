'use strict';

// A warning is expected only after the matching simulated filesystem refusal.
function injectedSaveWarnings(enabled) {
  let pending = 0;
  let stack = false;
  let matched = 0;
  return {
    observe(row) {
      stack = false;
      if (enabled && row.event === 'save_sync_failed' && row.payload.path === 'signal-weaving.s01.cfg'
          && ['Error: QA checkpoint refusal', 'Error: QA receipt refusal'].includes(row.payload.message)) pending++;
    },
    accept(message) {
      if (enabled && pending > 0 && message === 'WARNING: Signal save failed; progress was not confirmed.') {
        pending--; matched++; stack = true; return true;
      }
      const expectedStack = stack && /^\s+at: push_warning \(core\/variant\/variant_utility\.cpp:\d+\)$/.test(message);
      stack = false;
      return expectedStack;
    },
    get counts() { return { pending, matched }; },
  };
}
module.exports = { injectedSaveWarnings };
