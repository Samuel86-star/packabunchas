'use strict';

function createMusic(host, source, report) {
  let player;
  let desired = false;
  let hidden = false;
  let state = 'idle';
  function update(next) {
    state = next;
    report('host_music', { state, audibleVerified: false });
  }
  function sync() {
    if (!desired || hidden) {
      if (player && !player.paused) player.pause();
      return;
    }
    try {
      if (!player) {
        player = host.createInnerAudioContext();
        player.onPlay(() => {
          update('playing');
          if (!desired || hidden) player.pause();
        });
        player.onPause(() => update('paused'));
        player.onError(error => {
          update('error');
          report('host_music_error', { message: String(error.errMsg || error) });
        });
        player.loop = true;
        player.src = source;
      }
      if (player.paused) player.play();
    } catch (error) {
      update('error');
      report('host_music_error', { message: String(error) });
    }
  }
  return {
    setActive(active) {
      if (active === desired) return;
      desired = active;
      sync();
    },
    setHidden(value) {
      if (value === hidden) return;
      hidden = value;
      sync();
    },
    getState: () => ({ state, audibleVerified: false }),
  };
}

module.exports = { createMusic };
