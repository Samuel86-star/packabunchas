import { createHash } from 'node:crypto';

const HEADER_SIZE = 112;
const FLAGS = 2;
const align = n => Math.ceil(n / 16) * 16;

export function readPack(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'GDPC' || bytes.readUInt32LE(4) !== 4
      || bytes.readUInt32LE(20) !== FLAGS) throw new Error('Expected Godot 4.7 unencrypted PCK v4');
  const base = Number(bytes.readBigUInt64LE(24));
  let cursor = Number(bytes.readBigUInt64LE(32));
  const count = bytes.readUInt32LE(cursor);
  cursor += 4;
  const entries = new Map();
  for (let i = 0; i < count; i++) {
    const length = bytes.readUInt32LE(cursor);
    cursor += 4;
    const name = bytes.subarray(cursor, cursor + length).toString('utf8').replace(/\0+$/, '').replace(/^res:\/\//, '');
    cursor += length;
    const offset = Number(bytes.readBigUInt64LE(cursor)) + base;
    const size = Number(bytes.readBigUInt64LE(cursor + 8));
    const digest = bytes.subarray(cursor + 16, cursor + 32);
    if (entries.has(name) || bytes.readUInt32LE(cursor + 32) !== 0 || offset + size > bytes.length) {
      throw new Error('Unexpected pack entry: ' + name);
    }
    const data = bytes.subarray(offset, offset + size);
    if (!createHash('md5').update(data).digest().equals(digest)) throw new Error('Pack digest mismatch: ' + name);
    entries.set(name, { data, digest });
    cursor += 36;
  }
  return { header: bytes.subarray(0, HEADER_SIZE), entries };
}

export function writePack(header, entries) {
  const buffers = [Buffer.from(header)];
  const directory = [Buffer.alloc(4)];
  let offset = 0;
  directory[0].writeUInt32LE(entries.size);
  for (const [name, { data, digest }] of entries) {
    const padded = align(data.length);
    // Match the root-relative directory entries emitted by the native v4 exporter.
    const nameBytes = Buffer.from(name);
    const nameLength = Math.ceil(nameBytes.length / 4) * 4;
    const record = Buffer.alloc(4 + nameLength + 36);
    record.writeUInt32LE(nameLength);
    nameBytes.copy(record, 4);
    record.writeBigUInt64LE(BigInt(offset), 4 + nameLength);
    record.writeBigUInt64LE(BigInt(data.length), 12 + nameLength);
    digest.copy(record, 20 + nameLength);
    directory.push(record);
    buffers.push(data, Buffer.alloc(padded - data.length));
    offset += padded;
  }
  buffers[0].writeBigUInt64LE(BigInt(HEADER_SIZE), 24);
  buffers[0].writeBigUInt64LE(BigInt(HEADER_SIZE + offset), 32);
  return Buffer.concat([...buffers, ...directory]);
}

export function partition(pack, owner) {
  const imported = new Map();
  for (const [name, row] of pack.entries) {
    if (!name.endsWith('.import') && !name.endsWith('.remap')) continue;
    for (const match of row.data.toString().matchAll(/path(?:\.\w+)?="res:\/\/([^"]+)"/g)) {
      const provider = owner(name);
      const existing = imported.get(match[1]);
      if (existing && existing !== provider) throw new Error('Conflicting imported owner: ' + match[1]);
      imported.set(match[1], provider);
    }
  }
  const groups = new Map();
  for (const [name, row] of pack.entries) {
    const key = imported.get(name) || owner(name);
    if (!groups.has(key)) groups.set(key, new Map());
    groups.get(key).set(name, row);
  }
  return new Map([...groups].map(([group, entries]) => [group, writePack(pack.header, entries)]));
}
