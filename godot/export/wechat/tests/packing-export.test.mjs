import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bakePackingFabric } from '../packing-export.mjs';

test('packing bake exposes Godot stderr even when the process exits zero', () => {
  const project = mkdtempSync(path.join(os.tmpdir(), 'wechat-bake-failure-'));
  const previous = process.env.GODOT_BIN;
  try {
    const source = path.resolve(import.meta.dirname, '../../..');
    mkdirSync(path.join(project, 'scenes/packing'), { recursive: true });
    mkdirSync(path.join(project, 'shared'));
    copyFileSync(path.join(source, 'shared/gesture_paint.gd'), path.join(project, 'shared/gesture_paint.gd'));
    for (const name of ['packing_board_art.gd', 'packing_attempt.gd']) {
      copyFileSync(path.join(source, 'scenes/packing', name), path.join(project, 'scenes/packing', name));
    }
    mkdirSync(path.join(project, 'assets/packing-route'), { recursive: true });
    mkdirSync(path.join(project, 'assets/packing-play'));
    writeFileSync(path.join(project, 'assets/packing-route/catalog.tres'), 'data = {"boards":[]}');
    const engine = path.join(project, 'failed-engine');
    writeFileSync(engine, '#!/bin/sh\nprintf "Godot test banner\\n"\nprintf "SCRIPT ERROR: Parse Error: injected selection failure\\n" >&2\nexit 0\n');
    chmodSync(engine, 0o755);
    process.env.GODOT_BIN = engine;
    assert.throws(() => bakePackingFabric(project), /Godot test banner[\s\S]*SCRIPT ERROR: Parse Error: injected selection failure/);
  } finally {
    if (previous === undefined) delete process.env.GODOT_BIN;
    else process.env.GODOT_BIN = previous;
    rmSync(project, { recursive: true, force: true });
  }
});
