import { spawnSync } from 'node:child_process';
import { readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const nativeProject = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function editorImportSource(source) {
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const setting = 'import/use_multiple_threads=false';
  const lines = source.match(/[^\n]*\n|[^\n]+$/g) || [];
  let firstEditor = -1;
  let inEditor = false;
  let found = false;
  for (let i = 0; i < lines.length; i++) {
    const header = lines[i].trim().match(/^\[([^\]]*)\]\s*(?:;.*)?$/);
    if (header) {
      inEditor = header[1].trim() === 'editor';
      if (inEditor && firstEditor < 0) firstEditor = i;
    } else if (inEditor && /^\s*import\/use_multiple_threads\s*=/.test(lines[i])) {
      lines[i] = found ? '' : lines[i].replace(/^[^\r\n]*/, setting);
      found = true;
    }
  }
  if (firstEditor >= 0) {
    if (!found) {
      if (!lines[firstEditor].endsWith('\n')) lines[firstEditor] += eol;
      lines.splice(firstEditor + 1, 0, setting + eol);
    }
    return lines.join('');
  }
  let prefix = source;
  if (prefix && !prefix.endsWith('\n')) prefix += eol;
  if (prefix && !prefix.endsWith(eol + eol)) prefix += eol;
  return prefix + '[editor]' + eol + setting + eol;
}

function sameEntry(candidate, original) {
  if (realpathSync(candidate) === realpathSync(original)) return true;
  // Case aliases and hard links can have distinct real paths but share one inode.
  const a = statSync(candidate, { bigint: true });
  const b = statSync(original, { bigint: true });
  return a.dev === b.dev && a.ino === b.ino;
}

function stagingFile(project, options) {
  const file = path.join(project, 'project.godot');
  for (const root of [nativeProject, options.nativeProject]) {
    if (!root) continue;
    if (sameEntry(project, root)) {
      throw new Error('Refusing to import the native Godot project: ' + project);
    }
    if (sameEntry(file, path.join(root, 'project.godot'))) {
      throw new Error('Refusing to import the native Godot project through a project.godot alias: ' + project);
    }
  }
  return file;
}

export function validatePreparedProject(project, options = {}) {
  stagingFile(project, options);
  if (!statSync(path.join(project, 'owners.json'), { throwIfNoEntry: false })?.isFile()
      || !statSync(path.join(project, 'wechat'), { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('External prepared project lacks owners.json or wechat/ staging markers');
  }
  // prepare.mjs copies this file verbatim. A stale adapter can call the new
  // image bridge with the old argument order and lose its callback.
  const adapter = path.join(project, 'shared/platform.gd');
  if (!statSync(adapter, { throwIfNoEntry: false })?.isFile()
      || !readFileSync(adapter).equals(readFileSync(new URL('./source/platform.gd', import.meta.url)))) {
    throw new Error('Prepared shared/platform.gd is missing or outdated. Run prepare.mjs again.');
  }
  // These ledgers, unlike the boards, pass through the audio/font rewrites unchanged.
  for (const file of ['packing/packing_attempt.gd', 'star-letter-weaving/signal_attempt.gd',
    'star-chart-puzzle/chart_attempt.gd', 'starport-convoy/convoy_attempt.gd']) {
    const staged = path.join(project, 'scenes', file);
    if (!statSync(staged, { throwIfNoEntry: false })?.isFile()
        || !readFileSync(staged).equals(readFileSync(path.join(nativeProject, 'scenes', file)))) {
      throw new Error('Missing or outdated hint rules in ' + file + '. Run prepare.mjs again.');
    }
  }
}

export function runWithSingleThreadedImport(project, importProject, options = {}) {
  const file = stagingFile(project, options);
  const original = readFileSync(file);
  const staged = editorImportSource(original.toString('utf8'));
  try {
    writeFileSync(file, staged);
    return importProject();
  } finally {
    writeFileSync(file, original);
  }
}

export function readGitSource(directory, execute = spawnSync) {
  function query(args) {
    try {
      const result = execute('git', ['-C', directory, ...args], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      if (!result || result.error || result.status !== 0) return null;
      return String(result.stdout || '').trim();
    } catch (_) {
      return null;
    }
  }
  const commit = query(['rev-parse', '--short=12', 'HEAD']);
  const status = query(['status', '--porcelain', '--untracked-files=all']);
  return { commit: commit || null, dirty: status === null ? null : status.length > 0 };
}
