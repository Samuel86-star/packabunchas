'use strict';
const { createBridge: createCoreBridge } = require('./bridge-core');
const { createRewardedVideoAdMock } = require('./rewarded-ad-mock');

// Only smoke and QA builds install the mock API.
function createBridge(wx, options = {}) {
  const schedule = options.setTimeout || setTimeout;
  const cancel = options.clearTimeout || clearTimeout;
  const pending = new Map();
  let nextId = 0;
  let disposed = false;
  function cancelPending() {
    for (const id of Array.from(pending.keys())) finish(id, 'cancelled');
  }
  const bridge = createCoreBridge(wx, { ...options, onHide: cancelPending });
  const { report, dispose } = bridge;
  function finish(id, status) {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    cancel(request.timer);
    request.ad.offClose(request.onClose);
    request.ad.offError(request.onError);
    request.ad.destroy();
    const result = { requestId: id, mode: request.mode, status,
      rewardGranted: status === 'completed', mock: true };
    report('reward_mock_result', result);
    try { request.callback(JSON.stringify(result)); }
    catch (error) { report('callback_error', { message: String(error) }); }
  }
  function requestReward(mode, callback) {
    if (disposed) throw new Error('Bridge disposed');
    if (!['completed', 'cancelled', 'failed', 'timeout'].includes(mode)) throw new Error('Unknown reward mock mode');
    if (typeof callback !== 'function') throw new Error('Reward callback required');
    const id = ++nextId;
    const ad = createRewardedVideoAdMock({ mode, schedule, cancel });
    const request = { mode, callback, timer: null, ad,
      onClose: (result) => {
        report('reward_mock_close', { requestId: id, isEnded: result && result.isEnded === true, mock: true });
        finish(id, result && result.isEnded === true ? 'completed' : 'cancelled');
      },
      onError: (error) => {
        report('reward_mock_sdk_error', { requestId: id, ...error, mock: true });
        finish(id, 'failed');
      } };
    pending.set(id, request);
    ad.onClose(request.onClose);
    ad.onError(request.onError);
    report('reward_mock_requested', { requestId: id, mode, mock: true });
    request.timer = schedule(() => finish(id, 'timeout'), options.timeoutMs || 3000);
    ad.load().then(() => {
      if (!pending.has(id)) return;
      report('reward_mock_loaded', { requestId: id, mock: true });
      return ad.show().then(() => {
        if (pending.has(id)) report('reward_mock_shown', { requestId: id, mock: true });
      });
    }).catch((error) => {
      if (!pending.has(id)) return; // onError may already have settled the same SDK failure.
      report('reward_mock_promise_error', { requestId: id, message: String(error.errMsg || error), mock: true });
      finish(id, 'failed');
    });
    return id;
  }
  bridge.requestReward = requestReward;
  bridge.dispose = () => {
    disposed = true;
    dispose();
    cancelPending();
  };
  return bridge;
}

module.exports = { createBridge };
