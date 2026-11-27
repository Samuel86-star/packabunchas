export const VIEWPORTS = {320: 568, 390: 844, 430: 932};
export const ART_WIDTH = 941;
export const ART_HEIGHT = 1672;
export const ENTRIES = {
  settings: {label: '设置', rect: [13, 21, 108, 91]},
  signal: {label: '星讯编织', rect: [104, 295, 273, 181]},
  chart: {label: '拼合星图', rect: [574, 320, 299, 183]},
  bridge: {label: '陨石立交', rect: [637, 602, 289, 192]},
  packing: {label: '船舱拼装', rect: [77, 1051, 452, 239]},
  convoy: {label: '星港编队', rect: [536, 1200, 367, 202]},
};

const clamp = t => Math.max(0, Math.min(1, t));
const smooth = t => { const s = clamp(t); return s * s * (3 - 2 * s); };
const curve = (t, points) => {
  for (let i = 1; i < points.length; i++) {
    const [end, value] = points[i];
    if (t <= end) {
      const [start, previous] = points[i - 1];
      return previous + (value - previous) * smooth((t - start) / (end - start));
    }
  }
  return 0;
};

export const CART_BEAT = {start: 0.22, end: 1.63};
const ARM = [[0,0], [.17,1], [.49,.88], [.82,-.12], [1.09,0]];
const CREW = [[0,0], [.24,1], [.61,.94], [.87,-.16], [1.04,0]];
const BLINK = [[0,0], [.09,1], [.19,0]];
export const IDLE_START = 5;
const IDLE_PERIOD = 42;
const DISTANT_CART = {start: 5.5, end: 8.3};

export function dockFrame(seconds, visit, reduce = false, deferReturnInspection = false) {
  const focus = visit === 'return' ? 'convoy' : 'packing';
  if (reduce) return {focus, arm: 0, crew: 0, cart: null, distantCart: null, blink: 0, lightMotion: 0};
  const returning = visit === 'return';
  const armStart = returning ? (deferReturnInspection ? 3 : 1.85) : .34;
  const cart = returning && seconds >= CART_BEAT.start && seconds < CART_BEAT.end
    ? (seconds - CART_BEAT.start) / (CART_BEAT.end - CART_BEAT.start)
    : null;
  const idle = seconds >= IDLE_START ? (seconds - IDLE_START) % IDLE_PERIOD : -1;
  const distantCart = idle >= DISTANT_CART.start && idle < DISTANT_CART.end
    ? (idle - DISTANT_CART.start) / (DISTANT_CART.end - DISTANT_CART.start)
    : null;
  return {
    focus,
    arm: curve(seconds - armStart, ARM) + .47 * curve(idle - 19.1, ARM),
    crew: curve(seconds - armStart - .18, CREW) + .74 * curve(idle - 3.4, CREW),
    cart,
    distantCart,
    blink: Math.max(curve(idle - 3.2, BLINK),curve(idle - 20.4, BLINK)),
    lightMotion: 1 - smooth((seconds - 4.25) / .75),
  };
}

export function dockLayout(width, height) {
  const scale = width / ART_WIDTH;
  const artHeight = ART_HEIGHT * scale;
  return {scale, top: Math.max(0, (height - artHeight) * .43), width, height};
}

export function entryRect(id, returning, layout) {
  const [x,y,w,h] = ENTRIES[id].rect;
  const areaHeight = returning && id === 'convoy' ? 245 : h;
  const width = Math.max(44, w * layout.scale);
  const height = Math.max(44, areaHeight * layout.scale);
  const centerY = layout.top + (y + areaHeight / 2) * layout.scale;
  return {
    x: Math.min(layout.width - width - 3, Math.max(3, (x + w / 2) * layout.scale - width / 2)),
    y: Math.min(layout.height - height - 3, Math.max(3, centerY - height / 2)),
    w: width, h: height,
  };
}
