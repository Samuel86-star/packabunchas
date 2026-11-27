// One-time transfer into an editable native scene. Asset sync never overwrites it.
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const godot = fileURLToPath(new URL('../', import.meta.url));
const sources = path.join(godot, '../art/motion/home');
const load = id => JSON.parse(readFileSync(path.join(sources, id + '.json'), 'utf8'));
const packing = load('packing');
const freight = load('freight');
const bounds = Object.fromEntries([...readFileSync(path.join(sources, 'packing.atlas'), 'utf8')
  .matchAll(/^([\w-]+)\s*\n  bounds: ([\d,]+)$/gm)]
  .map(match => [match[1], match[2].split(',').map(Number)]));
const num = value => String(Number(value.toFixed(7)));
const vec = (x, y) => `Vector2(${num(x)}, ${num(y)})`;
const rect = values => 'Rect2(' + values.map(num).join(', ') + ')';
const subId = id => id.replaceAll('-', '_');
const textures = ['packing', 'packing-actor-backfill', 'packing-doorframe-occlusion', 'packing-ramp',
  'packing-ramp-backfill', 'platform-clean', 'cart-red', 'cart-gold'];
const out = ['[gd_scene format=3]', '',
  '[ext_resource type="Script" path="res://scenes/home/home_actors.gd" id="ActorScript"]',
  '[ext_resource type="Shader" path="res://scenes/home/home_actor_shadow.gdshader" id="Shadow"]',
  '[ext_resource type="Shader" path="res://scenes/home/home_actor_light.gdshader" id="Light"]',
  ...textures.map(id => `[ext_resource type="Texture2D" path="res://assets/${id}.png" id="${id}"]`), ''];

for (const [id, area] of Object.entries(bounds)) {
  out.push(`[sub_resource type="AtlasTexture" id="${subId(id)}"]`,
    'atlas = ExtResource("packing")', 'region = ' + rect(area), 'filter_clip = true', '');
}

function animation(id, name, length, tracks) {
  out.push(`[sub_resource type="Animation" id="${id}"]`, `resource_name = "${name}"`, `length = ${length}`);
  tracks.forEach(({target, keys, axis, map, groupOffset}, track) => {
    const frames = keys.map(key => ({time: key.time ?? 0, value: map(key[axis] ?? 0), in: [0, 0], out: [0, 0]}));
    for (let index = 0; index < frames.length - 1; index++) {
      const first = frames[index], last = frames[index + 1];
      const oneThird = (last.time - first.time) / 3, rise = (last.value - first.value) / 3;
      const bezier = keys[index].curve?.slice(groupOffset, groupOffset + 4);
      if (bezier?.length === 4) {
        first.out = [bezier[0] - first.time, map(bezier[1]) - first.value];
        last.in = [bezier[2] - last.time, map(bezier[3]) - last.value];
      } else if (keys[index].curve === 'stepped') {
        throw Error('A discrete source track requires an explicit Godot transition');
      } else {
        first.out = [oneThird, rise];
        last.in = [-oneThird, -rise];
      }
    }
    const values = frames.flatMap(frame => [frame.value, ...frame.in, ...frame.out]);
    out.push(`tracks/${track}/type = "bezier"`,
      `tracks/${track}/path = NodePath("${target}")`,
      `tracks/${track}/keys = {"times": PackedFloat32Array(${frames.map(frame => num(frame.time)).join(', ')}), "points": PackedFloat32Array(${values.map(num).join(', ')}), "handle_modes": PackedInt32Array(${frames.map(() => '0').join(', ')})}`);
  });
  out.push('', `[sub_resource type="AnimationLibrary" id="${id}Library"]`,
    `_data = {&"${name}": SubResource("${id}")}`, '');
}

const berthTracks = [];
for (const bone of packing.bones.slice(1)) {
  const path = 'Berth/' + bone.name, motion = packing.animations['prepare-loading'].bones[bone.name];
  berthTracks.push(
    {target: path + ':position:x', keys: motion.translate, axis: 'x', map: x => bone.x + x, groupOffset: 0},
    {target: path + ':position:y', keys: motion.translate, axis: 'y', map: y => -(bone.y + y), groupOffset: 4},
  );
  if (motion.rotate) berthTracks.push(
    {target: path + ':rotation', keys: motion.rotate, axis: 'value', map: angle => -angle * Math.PI / 180, groupOffset: 0},
  );
}
animation('Berth', 'prepare_loading', 3.68, berthTracks);
const freightTracks = ['cart-red', 'cart-gold'].flatMap(name => {
  const keys = freight.animations['freight-loop'].bones[name].translate;
  return [{target: `Freight/${name}:position:x`, keys, axis: 'x', map: x => x * 942 / 720, groupOffset: 0},
    {target: `Freight/${name}:position:y`, keys, axis: 'y', map: y => -y * 1670 / 1280, groupOffset: 4}];
});
animation('Freight', 'freight_loop', 16.0, freightTracks);

function node(name, type, parent, properties = []) {
  out.push(`[node name="${name}" type="${type}"${parent ? ` parent="${parent}"` : ''}]`, ...properties, '');
}
function sprite(name, parent, source, position, size, sourceSize, centered = false) {
  node(name, 'Sprite2D', parent, [`texture = ${source}`, `position = ${vec(...position)}`,
    `scale = ${vec(size[0] / sourceSize[0], size[1] / sourceSize[1])}`, `centered = ${centered}`]);
}
const ext = id => `ExtResource("${id}")`;
const sub = id => `SubResource("${subId(id)}")`;
node('Actors', 'Node2D', null, ['texture_filter = 4', 'script = ExtResource("ActorScript")',
  'shadow_shader = ExtResource("Shadow")', 'light_shader = ExtResource("Light")']);
node('Freight', 'Node2D', '.', ['position = Vector2(550, 1240)']);
sprite('EmptyPlatform', 'Freight', ext('platform-clean'), [0, 0], [392, 254], [599, 389]);
for (const name of ['cart-red', 'cart-gold']) {
  node(name, 'Node2D', 'Freight');
  sprite('Car', `Freight/${name}`, ext(name), [0, 0], [392, 254], [599, 389]);
}
node('Berth', 'Node2D', '.', ['position = Vector2(39, 1070)']);
const berthSize = [525, 330], berthSource = [803, 506];
for (const [name,id] of [['ActorBackfill','packing-actor-backfill'],['RampBackfill','packing-ramp-backfill']])
  sprite(name, 'Berth', ext(id), [0, 0], berthSize, berthSource);
node('Ramp', 'Node2D', 'Berth');
sprite('Board', 'Berth/Ramp', ext('packing-ramp'), [0, 0], berthSize, berthSource);
for (const slot of packing.slots) {
  const bone = packing.bones.find(item => item.name === slot.bone);
  const parentPath = `Berth/${bone.name}`;
  if (packing.slots.find(item => item.bone === slot.bone) === slot)
    node(bone.name, 'Node2D', 'Berth', [`position = ${vec(bone.x, -bone.y)}`]);
  const attachment = packing.skins[0].attachments[slot.name][slot.attachment];
  sprite(slot.name, parentPath, sub(slot.attachment), [attachment.x, -attachment.y],
    [attachment.width, attachment.height], bounds[slot.attachment].slice(2), true);
}
sprite('Doorframe', 'Berth', ext('packing-doorframe-occlusion'), [0, 0], berthSize, berthSource);
for (const id of ['Berth', 'Freight'])
  node(id + 'Motion', 'AnimationPlayer', '.', ['callback_mode_process = 2', `libraries = {&"": ${sub(id + 'Library')}}`]);
writeFileSync(path.join(godot, 'scenes/home/home_actors.tscn'), out.join('\n'));
