import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const assets = new URL('../../assets/art/journal-source/home/handmade/working-dock/assembly/', import.meta.url);
const rig = JSON.parse(await readFile(new URL('assembly.json', assets), 'utf8'));
const cuts = JSON.parse(await readFile(new URL('source/cuts.json', assets), 'utf8'));

test('两根钳爪在近侧跨过舱口边框，连续连接到腕部', () => {
  const slots = rig.slots.map(slot => slot.name);
  assert.ok(slots.indexOf('hatch-lip') < slots.indexOf('arm-tool'));
  assert.ok(slots.indexOf('hatch-lip') < slots.indexOf('arm-jaw-front'));
  assert.equal(rig.slots.find(slot => slot.name === 'arm-tool').bone, 'wrist');
  assert.equal(rig.slots.find(slot => slot.name === 'arm-jaw-front').bone, 'wrist');
  assert.equal(rig.slots.find(slot => slot.name === 'hatch-lip').bone, 'root');
});

test('接触期间三个关节保持对位姿态，收臂后回到待机姿态', () => {
  const [start, end] = cuts.contact.dwell;
  for (const name of ['shoulder', 'elbow', 'wrist']) {
    const track = rig.animations.assemble.bones[name].rotate;
    const contact = track.filter(key => key.time >= start && key.time <= end);
    assert.equal(contact[0].time, start);
    assert.equal(contact.at(-1).time, end);
    assert.ok(contact.every(key => key.value === contact[0].value), `${name} moves while touching the hull`);
    assert.equal(track[0].value, track.at(-1).value);
  }
});

test('接触姿态让两根钳爪伸入开口，工具方向保持稳定', () => {
  const [originX, originY] = cuts.origin;
  let x = originX;
  let y = originY;
  let angle = 0;
  for (const name of ['shoulder', 'elbow', 'wrist']) {
    const bone = rig.bones.find(item => item.name === name);
    x += bone.x * Math.cos(angle) - bone.y * Math.sin(angle);
    y -= bone.x * Math.sin(angle) + bone.y * Math.cos(angle);
    angle += rig.animations.assemble.bones[name].rotate.find(key => key.time === 1.07).value * Math.PI / 180;
  }
  assert.ok(Math.abs(angle) < 1e-6);
  for (const [sourceX, sourceY] of [[375, 314], [381, 331]]) {
    const tipX = x + sourceX - cuts.pivots.wrist[0];
    const tipY = y + sourceY - cuts.pivots.wrist[1];
    assert.ok(tipX >= 340 && tipX <= 375, `Jaw tip at ${tipX} stays outside the contact zone`);
    assert.ok(tipY >= 318 && tipY <= 349, `Jaw tip at ${tipY} misses the opening`);
  }
});
