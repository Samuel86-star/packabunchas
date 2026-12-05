'use strict';

// Deliberately independent of wx.createRewardedVideoAd. Never contacts an ad SDK.
function createRewardedVideoAdMock({ mode, schedule = setTimeout, cancel = clearTimeout }) {
  const closeListeners = new Set();
  const errorListeners = new Set();
  let destroyed = false;
  let loaded = false;
  let showing = false;
  let timer = null;
  return {
    onClose(fn) { closeListeners.add(fn); },
    offClose(fn) { closeListeners.delete(fn); },
    onError(fn) { errorListeners.add(fn); },
    offError(fn) { errorListeners.delete(fn); },
    load() {
      return Promise.resolve().then(() => {
        if (destroyed) throw new Error('Mock ad destroyed');
        if (mode === 'failed') {
          const error = { errCode: 1004, errMsg: 'Mock no ad fill', mock: true };
          for (const fn of errorListeners) fn(error);
          throw error;
        }
        loaded = true;
      });
    },
    show() {
      return Promise.resolve().then(() => {
        if (destroyed || !loaded || showing) throw new Error('Mock ad not ready');
        showing = true;
        // Timeout represents a loaded/shown ad whose SDK never delivers onClose/onError.
        if (mode !== 'timeout') timer = schedule(() => {
          if (destroyed) return;
          showing = false;
          for (const fn of closeListeners) fn({ isEnded: mode === 'completed' });
        }, 80);
      });
    },
    destroy() {
      destroyed = true;
      cancel(timer);
      closeListeners.clear();
      errorListeners.clear();
    },
  };
}

module.exports = { createRewardedVideoAdMock };
