'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');

const root = process.env.TEST_PACKAGE || path.resolve('godot/export/wechat/generated/project');

test('the Godot JS factory is registered in the main package before runtime starts', () => {
  const mainFactory = path.join(root, 'godot-engine.js');
  assert.ok(existsSync(mainFactory), 'Main package must contain godot-engine.js for hosts that fail to register subpackage JS modules');
  const entry = readFileSync(path.join(root, 'game.js'), 'utf8');
  assert.match(entry, /loadOfficialModule:\s*\(\)\s*=>\s*require\('\.\/godot-engine'\)/,
    'game.js must load the main-package engine factory');
  assert.ok(!entry.includes("require('./runtime/godot/game')"),
    'Startup must not depend on a nested subpackage JS module registry');
  assert.ok(readFileSync(mainFactory).equals(readFileSync(path.join(root, 'runtime/godot/game.js'))),
    'Main-package and runtime engine factories must be byte-identical');
});
