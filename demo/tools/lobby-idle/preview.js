import {createLobbyIdleView, DEFAULT_MIX, idleFrame, LAYOUTS, MIXER} from './motion.js';

const field = id => document.getElementById(id);
const canvas = document.querySelector('canvas');
const visit = field('visit');
const viewport = field('viewport');
const reduce = field('reduce');
const pause = field('pause');
const timeControl = field('time');
const clock = field('clock');
const status = field('status');
const mixer = field('mixer');
const reducedPreference = matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const mix = {...DEFAULT_MIX};
const sliders = [];

if (params.get('state') === 'return') visit.value = 'return';
if (Object.hasOwn(LAYOUTS,params.get('size'))) viewport.value = params.get('size');
reduce.checked = reducedPreference.matches;

let loadedView;
let pendingArt = 0;
let renderId = 0;
let last = 0;
let now = 0;
let paused = false;

for (const [key,spec] of Object.entries(MIXER)) {
  const label = document.createElement('label');
  label.className = 'slider';
  const name = document.createElement('span');
  name.textContent = spec.label;
  const input = document.createElement('input');
  input.type = 'range';
  input.id = key;
  input.min = spec.min;
  input.max = spec.max;
  input.step = spec.step;
  input.value = spec.value;
  label.htmlFor = key;
  const output = document.createElement('output');
  output.htmlFor = key;
  const update = () => {
    mix[key] = input.valueAsNumber;
    output.value = mix[key] + (spec.unit ?? '');
  };
  input.addEventListener('input',() => {
    update();
    paint();
  });
  sliders.push({input,spec,update});
  update();
  label.append(name,input,output);
  mixer.append(label);
}

function running() {
  return !paused && !reduce.checked && !document.hidden;
}

function paint() {
  if (!loadedView) return;
  const frame = idleFrame(now,visit.value,mix,!reduce.checked);
  loadedView.draw(frame,2);
  canvas.dataset.focus = frame.focus;
  canvas.dataset.time = now.toFixed(2);
  timeControl.value = Math.min(Number(timeControl.max),now);
  clock.value = now.toFixed(1) + ' 秒';
}

function step(milliseconds) {
  renderId = 0;
  now += last ? Math.min(0.06,(milliseconds-last)/1000) : 0;
  last = milliseconds;
  paint();
  if (running()) renderId = requestAnimationFrame(step);
}

function restartClock() {
  cancelAnimationFrame(renderId);
  renderId = 0;
  last = 0;
  paint();
  if (loadedView && running()) renderId = requestAnimationFrame(step);
}

async function loadViewport() {
  const ticket = ++pendingArt;
  const layout = LAYOUTS[viewport.value];
  status.textContent = '正在读取分层素材…';
  const art = new Image();
  art.src = new URL(`../../../assets/art/journal-source/home/handmade/lobby-idle/stage-${layout.width}.webp`,import.meta.url).href;
  try {
    await art.decode();
    if (ticket !== pendingArt) return;
    if (art.naturalWidth !== layout.width || art.naturalHeight !== layout.height) throw Error('Unexpected source size');
    const pixelRatio = Math.min(2,devicePixelRatio || 1);
    canvas.width = Math.round(layout.width*pixelRatio);
    canvas.height = Math.round(layout.height*pixelRatio);
    canvas.style.width = layout.width + 'px';
    canvas.style.aspectRatio = `${layout.width} / ${layout.height}`;
    canvas.getContext('2d').setTransform(pixelRatio,0,0,pixelRatio,0,0);
    loadedView = createLobbyIdleView(canvas,art,layout);
    canvas.dataset.viewport = layout.width;
    status.textContent = '';
    restartClock();
  } catch {
    if (ticket === pendingArt) status.textContent = '素材读取失败，请重新选择尺寸或刷新。';
  }
}

function setPaused(value) {
  paused = value;
  pause.textContent = paused ? '继续' : '暂停';
  restartClock();
}

pause.addEventListener('click',() => setPaused(!paused));
field('restart').addEventListener('click',() => {
  now = 0;
  setPaused(false);
});
field('defaults').addEventListener('click',() => {
  for (const {input,spec,update} of sliders) {
    input.value = spec.value;
    update();
  }
  paint();
});
timeControl.addEventListener('input',() => {
  now = timeControl.valueAsNumber;
  setPaused(true);
});
visit.addEventListener('change',() => {
  now = 0;
  restartClock();
});
viewport.addEventListener('change',loadViewport);
reduce.addEventListener('change',restartClock);
reducedPreference.addEventListener('change',event => {
  reduce.checked = event.matches;
  restartClock();
});
document.addEventListener('visibilitychange',restartClock);
loadViewport();
