import {createEffect} from './effects.js';

const select = document.querySelector('#size');
const play = document.querySelector('#play');
const slider = document.querySelector('#time');
const elapsed = document.querySelector('#elapsed');
const reduce = document.querySelector('#reduce');
const status = document.querySelector('#status');
const canvases = ['sky', 'water'].map(kind => document.querySelector('#' + kind));
const query = new URLSearchParams(location.search);
reduce.checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
let time = 0;
let moving = !query.has('paused') && !reduce.checked;
let last = performance.now();

async function start() {
  const effects = await Promise.all(canvases.map(canvas => createEffect(canvas, canvas.id)));
  function paint() {
    effects.forEach(effect => effect.draw(time, !reduce.checked));
    slider.value = time;
    elapsed.value = `${time.toFixed(2)} s`;
    play.textContent = moving ? '暂停' : '播放';
  }
  function resize() {
    const width = Number(select.value);
    const ratio = devicePixelRatio || 1;
    canvases.forEach((canvas, index) => {
      const height = (index === 0 ? 535 : 792) * width / 941;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      document.querySelector(`#${canvas.id}-size`).textContent = `大厅中实际区域 ${width} × ${height.toFixed(1)} px`;
    });
    paint();
  }
  function seek(seconds) {
    time = Math.max(0, seconds);
    slider.max = Math.max(24, Math.ceil(time / 24) * 24);
    moving = false;
    paint();
  }
  play.onclick = () => { moving = !moving; paint(); };
  slider.oninput = () => seek(Number(slider.value));
  reduce.onchange = () => { moving = !reduce.checked; paint(); };
  select.onchange = resize;
  function tick(now) {
    if (moving) {
      time += Math.min(0.06, (now - last) / 1000);
      slider.max = Math.max(24, Math.ceil(time / 24) * 24);
      paint();
    }
    last = now;
    requestAnimationFrame(tick);
  }
  globalThis.dockEnvironment = {seek, resize, renderers: effects.map(effect => effect.renderer)};
  resize();
  status.textContent = '两份独立 WebGL 小样已就绪';
  document.body.dataset.ready = 'true';
  requestAnimationFrame(tick);
}
start().catch(error => {
  console.error(error);
  status.textContent = `载入失败 · ${error.message}`;
});
