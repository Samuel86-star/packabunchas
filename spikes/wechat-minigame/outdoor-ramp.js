// Generated from art/motion/home/lobby/ramp-painter.js. Do not edit.
const unit = (n) => Math.max(0, Math.min(1, n));
const fade = (time, start, end) => {
  const t = unit((time - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const pulse = (time, start, peak, end) => fade(time, start, peak) * (1 - fade(time, peak, end));

const hingeX = 286;
const hingeY = 220;
const hingeSlope = .018;
const berthWidth = 525;
const berthHeight = 330;

const rampLights = [
  [337, 286],
  [323, 268],
  [310, 251],
  [295, 233],
];

function rampPoseAt(time) {
  return {
    lift: fade(time, .55, 1.06) * (1 - fade(time, 1.10, 1.68)),
    lights: rampLights.map((_, index) => {
      const start = 1.69 + index * .19;
      return pulse(time, start, start + .15, start + .54);
    }),
    interior: pulse(time, 2.28, 2.64, 3.52),
  };
}

function createRampPainter(board, backing, glow) {
  return (context, time) => {
    const { lift, lights, interior } = rampPoseAt(time);
    context.drawImage(backing, 0, 0, berthWidth, berthHeight);
    // The shadow remains on the ground as the toe leaves or touches it.
    glow(context, 367, 291, 42 + lift * 2, 7 + lift, '56,29,21', .29 - lift * .07, 'multiply', -.1);
    context.save();
    // The affine transform changes the projected depth around a fixed hinge
    // line. Points on the hinge remain fixed while the toe rises inward.
    const dx = -.026 * lift;
    const dy = -.095 * lift;
    const offset = hingeSlope * hingeX - hingeY;
    context.transform(1 - dx * hingeSlope, -dy * hingeSlope, dx, 1 + dy, dx * offset, dy * offset);
    context.drawImage(board, 0, 0, berthWidth, berthHeight);
    rampLights.forEach(([x, y], index) => {
      glow(context, x, y, 15.5, 6, '255,180,60', lights[index] * .71, 'screen', .83);
      glow(context, x, y, 6.8, 3.2, '255,235,160', lights[index] * .8, 'screen', .83);
    });
    context.restore();
    glow(context, 312, 178, 30, 22, '255,164,46', interior * .42);
    glow(context, 316, 184, 19, 11, '255,214,120', interior * .56);
  };
}

module.exports={rampPoseAt,createRampPainter};
