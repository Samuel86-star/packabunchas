const source = new URL('../../../assets/art/journal-source/home/handmade/working-dock/assembly/', import.meta.url);
const query = new URLSearchParams(location.search);
const revision = query.get('revision') ?? 'aperture-entry';
const officialRuntime = 'https://cdn.jsdelivr.net/npm/@esotericsoftware/spine-canvas@4.2.119/dist/esm/spine-canvas.mjs';
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const stage = document.querySelector('#stage');
const view = document.querySelector('#view');
const phone = document.querySelector('#phone');
const button = document.querySelector('#play');
const slider = document.querySelector('#time');
const elapsed = document.querySelector('#elapsed');
const status = document.querySelector('#status');

function assetURL(name) {
  const url = new URL(name, source);
  url.searchParams.set('revision', revision);
  return url;
}

async function read(name, type) {
  const response = await fetch(assetURL(name), {cache: 'no-store'});
  if (!response.ok) throw new Error(`${name} · HTTP ${response.status}`);
  return response[type]();
}

async function readImage(name) {
  const image = new Image();
  image.src = assetURL(name).href;
  await image.decode();
  return image;
}

async function start() {
  const override = query.get('runtime');
  const runtime = override ? new URL(override, location.href) : new URL(officialRuntime);
  if (override && runtime.origin !== location.origin) throw new Error('本地运行库需与预览同源');
  const plate = await readImage('berth-clean.png');
  context.drawImage(plate, 0, 0);
  const [spine, atlasText, atlasImage, rig, cuts, foreground] = await Promise.all([
    import(runtime.href), read('assembly.atlas', 'text'), readImage('assembly.png'),
    read('assembly.json', 'json'), read('source/cuts.json', 'json'), readImage('berth-foreground.png'),
  ]);

  const atlas = new spine.TextureAtlas(atlasText);
  atlas.pages[0].setTexture(new spine.CanvasTexture(atlasImage));
  const reader = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(atlas));
  const data = reader.readSkeletonData(rig);
  const skeleton = new spine.Skeleton(data);
  const animation = data.findAnimation('assemble');
  const renderer = new spine.SkeletonRenderer(context);
  const [originX, originY] = cuts.origin;

  function draw(seconds, layer) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (layer !== 'rig') context.drawImage(plate, 0, 0);
    if (layer === 'plate') return;
    skeleton.setToSetupPose();
    if (layer !== 'setup') {
      animation.apply(skeleton, 0, seconds, false, [], 1, spine.MixBlend.setup, spine.MixDirection.mixIn);
    }
    skeleton.updateWorldTransform(spine.Physics.none);
    context.save();
    context.translate(originX, originY);
    context.scale(1, -1);
    renderer.draw(skeleton);
    context.restore();
    if (layer !== 'rig') context.drawImage(foreground, 0, 0);
  }

  let time = 0;
  let playing = !query.has('paused') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastFrame = performance.now();
  function paint() {
    draw(time, view.value);
    slider.value = time;
    elapsed.value = `${time.toFixed(2)} s`;
    slider.disabled = view.value === 'plate' || view.value === 'setup';
    button.disabled = slider.disabled;
    button.textContent = playing ? '暂停' : '播放';
  }
  function seek(seconds, layer = view.value) {
    playing = false;
    time = Math.max(0, Math.min(animation.duration, seconds));
    view.value = layer;
    paint();
  }
  function tick(now) {
    if (playing && !slider.disabled) {
      time = (time + Math.min((now - lastFrame) / 1000, 0.06)) % animation.duration;
      paint();
    }
    lastFrame = now;
    requestAnimationFrame(tick);
  }
  button.onclick = () => { playing = !playing; paint(); };
  slider.oninput = () => seek(Number(slider.value));
  view.onchange = paint;
  phone.onchange = () => stage.classList.toggle('phone', phone.checked);
  slider.max = animation.duration;
  status.textContent = 'Spine Canvas 4.2 · 独立泊位';
  globalThis.dockAssembly = {seek, duration: animation.duration};
  paint();
  requestAnimationFrame(tick);
}

start().catch(error => {
  console.error(error);
  status.textContent = `小样加载失败 · ${error.message}`;
});
