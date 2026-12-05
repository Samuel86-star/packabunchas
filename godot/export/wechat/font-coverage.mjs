import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

// Read actual Unicode -> nonzero glyph mappings; manifests are provenance, not evidence.
export function readCmap(bytes) {
  const tables = bytes.readUInt16BE(4);
  let cmap;
  for (let i = 0; i < tables; i++) {
    const at = 12 + i * 16;
    if (bytes.toString('ascii', at, at + 4) === 'cmap') cmap = bytes.readUInt32BE(at + 8);
  }
  if (cmap === undefined) throw new Error('Font has no cmap');
  const codes = new Set();
  for (let i = 0; i < bytes.readUInt16BE(cmap + 2); i++) {
    const record = cmap + 4 + i * 8;
    const platform = bytes.readUInt16BE(record), encoding = bytes.readUInt16BE(record + 2);
    if (platform !== 0 && !(platform === 3 && [1, 10].includes(encoding))) continue;
    const at = cmap + bytes.readUInt32BE(record + 4), format = bytes.readUInt16BE(at);
    if (format === 12) {
      for (let g = 0; g < bytes.readUInt32BE(at + 12); g++) {
        const p = at + 16 + g * 12, start = bytes.readUInt32BE(p), end = bytes.readUInt32BE(p + 4), glyph = bytes.readUInt32BE(p + 8);
        for (let c = start; c <= end; c++) if (glyph + c - start) codes.add(c);
      }
    } else if (format === 4) {
      const count = bytes.readUInt16BE(at + 6) / 2;
      const ends = at + 14, starts = ends + count * 2 + 2, deltas = starts + count * 2, offsets = deltas + count * 2;
      for (let s = 0; s < count; s++) {
        const end = bytes.readUInt16BE(ends + s * 2), start = bytes.readUInt16BE(starts + s * 2);
        const delta = bytes.readInt16BE(deltas + s * 2), offset = bytes.readUInt16BE(offsets + s * 2);
        for (let c = start; c <= end && c < 0xffff; c++) {
          let glyph = offset ? bytes.readUInt16BE(offsets + s * 2 + offset + (c - start) * 2) : c;
          if (!offset || glyph) glyph = (glyph + delta) & 0xffff;
          if (glyph) codes.add(c);
        }
      }
    }
  }
  return codes;
}

export function sourceFiles(directory) {
  return readdirSync(directory, {withFileTypes: true}).flatMap(entry => {
    if (entry.name.startsWith('.') || ['tests', 'source', 'tools', 'export'].includes(entry.name)) return [];
    const name = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(name) : /\.(gd|tscn|tres)$/.test(name) ? [name] : [];
  });
}

export function requiredCharacters(project, extraFiles = []) {
  const origins = new Map();
  for (let code = 32; code < 127; code++) origins.set(code, '<runtime ASCII>');
  for (const name of [...sourceFiles(project), ...extraFiles]) {
    // Match comments as well as strings so quoted comments cannot become runtime text.
    const text = readFileSync(name, 'utf8');
    const tokens = text.match(/#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g) || [];
    for (const token of tokens) {
      if (token.startsWith('#')) continue;
      const decoded = token.replace(/\\u([0-9a-f]{4})/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
      for (const char of decoded) {
        if (char.codePointAt(0) > 127) {
          if (!origins.has(char.codePointAt(0))) origins.set(char.codePointAt(0), path.relative(project, name));
        }
      }
    }
  }
  return origins;
}

export function validateFontCoverage(project, extraFiles = []) {
  const needed = requiredCharacters(project, extraFiles);
  const faces = {};
  for (const name of ['star-journal.ttf', 'storybook-display.ttf']) {
    const cmap = readCmap(readFileSync(path.join(project, 'assets', name)));
    const missing = [...needed].filter(([code]) => !cmap.has(code));
    if (missing.length) throw new Error('Missing runtime font glyphs in ' + name + ': ' + missing.map(([c, file]) => `${String.fromCodePoint(c)} U+${c.toString(16).toUpperCase()} (${file})`).join(', '));
    faces[name] = cmap.size;
  }
  return {required: needed.size, covered: needed.size, faces};
}
