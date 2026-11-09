const EFFECTS = {
  place: [440, 0.11],
  erase: [260, 0.12],
  undo: [330, 0.14],
  reject: [180, 0.16],
  launch: [392, 0.23],
  arrival: [523, 0.22],
  success: [659, 0.35],
  click: [370, 0.09],
};

// The controller calls unlock from a real user gesture. Nothing creates audio on import.
export function createAudio() {
  let context = null,
    master = null,
    timer = null;
  let sound = true,
    music = false,
    unlocked = false,
    suspended = false,
    disposed = false;
  let unavailable = false,
    pending = null;
  function stopTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }
  function tone(frequency, duration, volume, destination, delay = 0) {
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator(),
      gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(start);
    oscillator.stop(start + duration + 0.01);
  }
  function scheduleMusic() {
    if (
      timer !== null ||
      !music ||
      !unlocked ||
      suspended ||
      disposed ||
      !context ||
      context.state !== 'running'
    )
      return;
    try {
      [130.81, 164.81, 196].forEach((frequency, i) =>
        tone(frequency, 2.8, 0.009, master, i * 0.12),
      );
      timer = setTimeout(() => {
        timer = null;
        scheduleMusic();
      }, 5200);
    } catch {
      stopTimer();
    }
  }
  function setMusicGain(value) {
    if (master && context) {
      try {
        master.gain.setValueAtTime(value, context.currentTime);
      } catch {
        /* Audio is optional. */
      }
    }
  }
  return {
    async unlock() {
      if (disposed || unavailable) return;
      if (pending) return pending;
      pending = (async () => {
        try {
          if (!context) {
            const AudioContextClass =
              globalThis.AudioContext || globalThis.webkitAudioContext;
            if (!AudioContextClass) {
              unavailable = true;
              return;
            }
            context = new AudioContextClass();
            master = context.createGain();
            master.gain.value = music ? 1 : 0;
            master.connect(context.destination);
          }
          // A blocked resume can be retried on a later real user gesture.
          if (context.state !== 'running') {
            try {
              await context.resume();
            } catch {
              return;
            }
          }
          if (disposed) return;
          if (suspended) {
            await context.suspend();
            return;
          }
          unlocked = context.state === 'running';
          if (unlocked) scheduleMusic();
        } catch {
          unavailable = true;
          stopTimer();
        }
      })();
      try {
        await pending;
      } finally {
        pending = null;
      }
    },
    setOptions(options = {}) {
      if (typeof options.sound === 'boolean') sound = options.sound;
      if (typeof options.music === 'boolean') {
        music = options.music;
        setMusicGain(music ? 1 : 0);
        if (music) scheduleMusic();
        else stopTimer();
      }
    },
    play(kind) {
      if (
        !Object.prototype.hasOwnProperty.call(EFFECTS, kind) ||
        !sound ||
        !unlocked ||
        suspended ||
        disposed ||
        context?.state !== 'running'
      )
        return;
      try {
        const [frequency, duration] = EFFECTS[kind];
        tone(frequency, duration, 0.035, context.destination);
      } catch {
        /* Playback failure must not affect the puzzle. */
      }
    },
    suspend() {
      suspended = true;
      stopTimer();
      if (context && context.state === 'running') {
        try {
          Promise.resolve(context.suspend()).catch(() => {});
        } catch {
          /* Audio is optional. */
        }
      }
    },
    resume() {
      if (disposed) return;
      suspended = false;
      if (!unlocked || !context) return;
      try {
        Promise.resolve(context.resume())
          .then(() => {
            if (disposed) return;
            if (suspended) {
              Promise.resolve(context.suspend()).catch(() => {});
              return;
            }
            scheduleMusic();
          })
          .catch(() => {});
      } catch {
        /* A later user gesture may unlock audio again. */
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stopTimer();
      if (master) {
        try {
          master.disconnect();
        } catch {
          /* Already closed. */
        }
      }
      if (context) {
        try {
          Promise.resolve(context.close()).catch(() => {});
        } catch {
          /* Already closed. */
        }
      }
    },
    get status() {
      if (disposed) return 'closed';
      if (unavailable) return 'unavailable';
      if (suspended) return 'suspended';
      return unlocked && context?.state === 'running' ? 'ready' : 'locked';
    },
  };
}
