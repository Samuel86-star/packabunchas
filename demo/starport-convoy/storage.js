import { initialTracks, validateTracks } from './model.js';
export const SAVE_KEY = 'packabunchas-starport-convoy:1';
export const HISTORY_LIMIT = 200;
export function createSave(levels, storage, key = SAVE_KEY) {
  const fresh = () => ({
    version: 1,
    current: levels[0].id,
    completed: [],
    boards: {},
  });
  let data = fresh(),
    blocked = false,
    issue = '';
  const validMap = (level, map) =>
    map &&
    typeof map === 'object' &&
    !Array.isArray(map) &&
    validateTracks(level, map).ok;
  try {
    const raw = storage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (
        parsed.version !== 1 ||
        !levels.some((l) => l.id === parsed.current) ||
        !Array.isArray(parsed.completed) ||
        !parsed.boards ||
        typeof parsed.boards !== 'object' ||
        Array.isArray(parsed.boards)
      )
        throw Error('invalid');
      if (
        parsed.completed.length > levels.length ||
        parsed.completed.some((id) => !levels.some((l) => l.id === id))
      )
        throw Error('invalid');
      for (const [id, board] of Object.entries(parsed.boards)) {
        const level = levels.find((l) => String(l.id) === id);
        if (
          !level ||
          !validMap(level, board?.tracks) ||
          !Array.isArray(board.history) ||
          board.history.length > HISTORY_LIMIT ||
          board.history.some((t) => !validMap(level, t))
        )
          throw Error('invalid');
      }
      data = parsed;
      data.completed = [...new Set(data.completed)];
    }
  } catch {
    blocked = true;
    issue = '旧存档无法读取，已保留原内容；本次可继续试玩。';
  }
  return {
    get data() {
      return data;
    },
    get blocked() {
      return blocked;
    },
    get issue() {
      return issue;
    },
    board(level) {
      return (data.boards[level.id] ||= {
        tracks: initialTracks(level),
        history: [],
      });
    },
    write() {
      if (blocked) return false;
      try {
        storage.setItem(key, JSON.stringify(data));
        issue = '';
        return true;
      } catch {
        issue = '设备未能保存，本次进度仍在内存中。';
        return false;
      }
    },
    repair() {
      blocked = false;
      issue = '';
      return this.write();
    },
  };
}
