const KEYS = ['sound', 'music', 'reducedMotion', 'introSeen'];
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

// Preferences have their own key and are written only after an explicit setting change.
export function createPreferences(
  storage,
  key = 'packabunchas-starport-convoy:preferences:1',
  defaults = {},
) {
  let data = {
    sound: true,
    music: false,
    reducedMotion: defaults?.reducedMotion === true,
    introSeen: false,
  };
  let issue = '',
    damaged = false;
  try {
    const raw = storage.getItem(key);
    if (raw !== null) {
      const saved = JSON.parse(raw);
      if (
        !saved ||
        typeof saved !== 'object' ||
        Array.isArray(saved) ||
        KEYS.some(
          (name) => has(saved, name) && typeof saved[name] !== 'boolean',
        )
      )
        throw Error('invalid preferences');
      for (const name of KEYS) if (has(saved, name)) data[name] = saved[name];
    }
  } catch {
    damaged = true;
    issue = '偏好设置无法读取，暂时使用默认值；修改设置后将尝试保存。';
  }
  return {
    get data() {
      return { ...data };
    },
    get issue() {
      return issue;
    },
    set(name, value, { automatic = false } = {}) {
      if (!KEYS.includes(name) || typeof value !== 'boolean') return false;
      data = { ...data, [name]: value };
      if (automatic && damaged) return false;
      try {
        storage.setItem(key, JSON.stringify(data));
        issue = '';
        damaged = false;
        return true;
      } catch {
        issue = '偏好设置未能保存，本次更改仍在内存中。';
        return false;
      }
    },
  };
}
