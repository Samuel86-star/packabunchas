'use strict';

// Emscripten's /dev/random fills 1 KiB at a time. Keep a bounded startup reserve
// because the Mini Game API is async and the engine expects synchronous reads.
const RESERVE_BYTES = 4096;

async function prepareEntropy(wx, nativeCrypto, report, timeoutMs = 1000) {
  if (typeof nativeCrypto?.getRandomValues === 'function') {
    try {
      const sample = new Uint8Array(1);
      nativeCrypto.getRandomValues(sample);
      sample.fill(0);
      return { crypto: nativeCrypto, source: 'Web Crypto' };
    } catch (_) {
      // A host may advertise Web Crypto without supplying working entropy.
    }
  }
  let timer;
  try {
    const manager = wx?.getUserCryptoManager?.();
    if (!manager || typeof manager.getRandomValues !== 'function') {
      throw new Error('wx.getUserCryptoManager().getRandomValues unavailable');
    }
    const reserve = await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Secure random reserve timed out')), timeoutMs);
      manager.getRandomValues({
        length: RESERVE_BYTES,
        success({ randomValues }) {
          if (randomValues?.byteLength !== RESERVE_BYTES) {
            reject(new Error('Secure random reserve length mismatch'));
            return;
          }
          resolve(new Uint8Array(randomValues));
        },
        fail: error => reject(new Error(error?.errMsg || 'Secure random reserve request failed')),
      });
    });
    const source = 'wx.getUserCryptoManager';
    let offset = 0;
    return { source, crypto: {
      getRandomValues(view) {
        if (!ArrayBuffer.isView(view) || view.byteLength > reserve.length - offset) {
          throw new Error('Secure random startup reserve exhausted or invalid view');
        }
        const target = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
        if (offset === 0 && target.length > 0) report('engine_entropy_used', { source });
        const end = offset + target.length;
        target.set(reserve.subarray(offset, end));
        reserve.fill(0, offset, end);
        offset = end;
        return view;
      },
    } };
  } catch (error) {
    report('engine_entropy_unavailable', { message: String(error) });
    return null;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { prepareEntropy };
