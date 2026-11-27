// A presentation-only pose adapter. It never updates progress or storage.
export function applyPackingPose(spine, skeleton, data, input = {}) {
  const total = Math.max(1, Number.isFinite(input.total) ? Math.floor(input.total) : 5);
  const modules = Math.max(0, Math.min(total, Number.isFinite(input.modules) ? Math.floor(input.modules) : 0));
  const powered = input.powered === true;
  const stable = input.reducedMotion === true || input.interrupted === true || !input.animation;
  const animation = stable ? (powered ? 'stable_complete' : 'stable_unpowered') : input.animation;
  const clip = data.findAnimation(animation);
  if (!clip) throw new Error(`Unknown packing animation: ${animation}`);
  skeleton.setToSetupPose();
  const frame = stable ? 0 : Math.max(0, Number.isFinite(input.frame) ? input.frame : 0);
  const time = animation === 'ambient_idle' ? frame / 30 % 6 : Math.min(frame / 30, clip.duration);
  clip.apply(skeleton, -1, time, false, [], 1, spine.MixBlend.replace, spine.MixDirection.mixIn);
  // JSON timelines are one final guide step. Confirmed progress supplies the
  // stable baseline; each berth instance has its own independent Skeleton.
  const step = 20 / total;
  const remaining = (total - modules) * step;
  for (const name of ['hinge_01', 'closure_clip']) {
    const bone = skeleton.findBone(name);
    if (animation === 'packing_advance_module') bone.y = bone.data.y + (bone.y - bone.data.y) * step / 4;
    bone.y += remaining;
  }
  // An unpowered berth cannot be lit by the ambient track. The close track owns
  // only its brief transition; cancelling it always returns to the snapshot.
  if (!powered && animation !== 'packing_close_and_light') skeleton.findSlot('window_warm').color.a = 0;
  if (stable) skeleton.findSlot('window_warm').color.a = powered ? .16 : 0;
  skeleton.updateWorldTransform(spine.Physics.none);
  return {animation,frame,time,total,modules,powered,stable,stepPx:step,remainingPx:remaining,
    windowAlpha:skeleton.findSlot('window_warm').color.a,
    berthAlpha:skeleton.findSlot('berth_warm').color.a,
    hingeY:skeleton.findBone('hinge_01').y,
    clipY:skeleton.findBone('closure_clip').y,
    clipRotation:skeleton.findBone('closure_clip').rotation};
}
