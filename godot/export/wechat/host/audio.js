'use strict';

function hostAudio(wx, tracks, report) {
  const voices = new Map();
  const idleEffects = [];
  const reportedTracks = new Set();
  let unlocked = false;
  let hidden = false;
  const muted = { Music: false, SFX: false };

  function sync(voice) {
    const silence = hidden || !unlocked || muted[voice.bus] || voice.paused;
    if (silence) {
      if (voice.fade) {
        clearInterval(voice.fade);
        voice.fade = null;
        voice.node.volume = voice.volume;
      }
      if (!voice.node.paused) voice.node.pause();
    } else if (voice.node.paused) {
      if (voice.first && voice.bus === 'Music') {
        voice.first = false;
        let step = 0;
        voice.node.volume = 0;
        voice.fade = setInterval(() => {
          if (++step >= 8) {
            clearInterval(voice.fade);
            voice.fade = null;
          }
          voice.node.volume = voice.volume * Math.min(step / 8, 1);
        }, 25);
      }
      voice.node.play();
    }
  }

  function stop(id, recycle = true) {
    const voice = voices.get(id);
    if (!voice) return;
    voices.delete(id);
    clearInterval(voice.fade);
    if (recycle && voice.bus === 'SFX' && idleEffects.length < 6 &&
        voice.node.offEnded && voice.node.offError && voice.node.offPlay) {
      voice.node.offEnded(voice.onEnded);
      voice.node.offError(voice.onError);
      voice.node.offPlay(voice.onPlay);
      voice.node.stop();
      idleEffects.push(voice.node);
      return;
    }
    voice.node.destroy();
  }
  return {
    setActive() {},
    getState: () => ({ unlocked, hidden, voices: voices.size, audibleVerified: false }),
    setHidden(value) { hidden = value; voices.forEach(sync); },
    unlock() {
      if (unlocked) return;
      unlocked = true;
      report('audio_first_touch', {});
      voices.forEach(sync);
    },
    setPreference(bus, enabled) {
      if (!(bus in muted)) return;
      muted[bus] = !enabled;
      voices.forEach(sync);
    },
    play(id, path, bus, volume, pitch, position, loop, paused, onEnded) {
      stop(id);
      const source = tracks[path];
      if (!source || (bus === 'SFX' && (muted.SFX || !unlocked || hidden))) {
        onEnded();
        return;
      }
      try {
        const node = (bus === 'SFX' ? idleEffects.pop() : null) || wx.createInnerAudioContext();
        const voice = { id, node, bus, paused, volume, first: true, fade: null };
        voices.set(id, voice);
        node.obeyMuteSwitch = false;
        node.startTime = position;
        node.loop = loop;
        node.volume = volume;
        node.playbackRate = pitch;
        node.src = source;
        voice.onEnded = () => {
          if (voices.get(id) !== voice) return;
          stop(id);
          onEnded();
        };
        voice.onError = error => {
          if (voices.get(id) !== voice) return;
          report('audio_error', { path, message: String(error.errMsg || error) });
          stop(id, false);
          onEnded();
        };
        voice.onPlay = () => {
          if (reportedTracks.has(path)) return;
          reportedTracks.add(path);
          report('audio_play', { path, bus });
        };
        node.onEnded(voice.onEnded);
        node.onError(voice.onError);
        node.onPlay(voice.onPlay);
        sync(voice);
      } catch (error) {
        stop(id, false);
        report('audio_error', { path, message: String(error) });
        onEnded();
      }
    },
    update(id, volume, paused) {
      const voice = voices.get(id);
      if (!voice) return;
      voice.paused = paused;
      voice.volume = volume;
      if (!voice.fade) voice.node.volume = volume;
      sync(voice);
    },
    stop,
  };
}
module.exports = { hostAudio };
