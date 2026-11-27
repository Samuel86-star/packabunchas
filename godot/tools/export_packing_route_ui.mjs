// Render isolated 2× UI pieces from the approved editable packing renderer.
// CANVAS_MODULE can point to an existing @napi-rs/canvas entry point.
import {writeFile} from 'node:fs/promises';
import {createPackingRenderer} from '../../art/ui/route/packing/source.mjs';
import {createPackingRouteBadges} from '../../demo/packing-route-badges.js';

const {createCanvas} = await import(process.env.CANVAS_MODULE || '@napi-rs/canvas');
const tile = 96;
const atlas = createCanvas(2 * tile * 4, 2 * tile * 2);
const context = atlas.getContext('2d');
const renderer = createPackingRenderer(context);
const faces = createPackingRouteBadges(context, renderer, 'serif');
const states = ['complete', 'current', 'locked', 'locked_checkpoint'];
for (const [index, state] of states.entries()) {
  context.save();
  context.scale(2, 2);
  faces.paint({state}, tile * index + 48, 43);
  context.restore();
}
for (const [index, reached, powered] of [[0, false, false], [1, true, false], [2, true, true]]) {
  context.save();
  context.scale(2, 2);
  renderer.drawJoint(tile * index + 48, tile + 43, 0, reached, powered);
  context.restore();
}
await writeFile(new URL('../../art/ui/route/packing/godot/trim.png', import.meta.url), atlas.toBuffer('image/png'));
