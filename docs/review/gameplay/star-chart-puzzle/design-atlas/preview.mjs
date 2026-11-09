import {puzzles, states, groups} from '../../../../../assets/art/journal-source/play/star-chart-puzzle/design-data.mjs';
import {loadAssets, render} from '../../../../../assets/art/journal-source/play/star-chart-puzzle/render.mjs';

const root = new URL('../../../../../', import.meta.url);
const query = new URLSearchParams(location.search);
const canvas = document.querySelector('#design');
const context = canvas.getContext('2d');
const stateSelect = document.querySelector('#state');
const sizeSelect = document.querySelector('#size');
const inspectInput = document.querySelector('#inspect');
const status = document.querySelector('#status');
const byId = new Map(states.map(state => [state.id, state]));
let assets, current;
if (query.get('capture') === '1') document.body.classList.add('capture');
inspectInput.checked = query.get('inspect') === '1';
for (const state of states) stateSelect.add(new Option(`${state.id} · ${state.title}`, state.id));

function dimension(value, fallback, min, max) {
  const n = Number(value ?? fallback);
  if (!Number.isInteger(n) || n < min || n > max) throw new Error(`无效画布尺寸：${value}`);
  return n;
}

function renderState(id, width = 390, height = 844) {
  const state = byId.get(id);
  if (!state) throw new Error(`未定义设计状态：${id}`);
  width = dimension(width, 390, 280, 1200);
  height = dimension(height, 844, 480, 2000);
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const metrics = render(context, {width, height, puzzle:puzzles[state.puzzle], state, assets});
  if (inspectInput.checked) {
    context.save();
    context.font = '10px sans-serif';
    for (const control of metrics.controls ?? []) {
      context.strokeStyle = control.enabled === false ? '#9b332c' : '#175da3';
      context.fillStyle = control.enabled === false ? '#9b332c20' : '#175da320';
      context.fillRect(control.x, control.y, control.w, control.h);
      context.strokeRect(control.x + .5, control.y + .5, control.w - 1, control.h - 1);
      context.fillStyle = context.strokeStyle;
      context.fillText(control.id, control.x + 2, control.y + 11);
      context.fillText(`${Math.round(control.w)}×${Math.round(control.h)} px`, control.x + 2, control.y + 23);
    }
    const reserved = metrics.layout?.capsuleReserved;
    const safeBottom = Number(metrics.layout?.safeBottom ?? 0);
    context.setLineDash([4,3]);
    context.strokeStyle='#7b3e91';context.fillStyle='#7b3e9124';
    if(reserved) {
      context.fillRect(reserved.x,reserved.y,reserved.w,reserved.h);
      context.strokeRect(reserved.x+.5,reserved.y+.5,reserved.w-1,reserved.h-1);
      context.fillStyle='#59316b';context.fillText('胶囊保留区',reserved.x+4,reserved.y+12);
    }
    if(safeBottom>0) {
      context.fillStyle='#a04e382a';context.fillRect(0,height-safeBottom,width,safeBottom);
      context.strokeStyle='#a04e38';context.strokeRect(.5,height-safeBottom+.5,width-1,safeBottom-1);
      context.textAlign='center';context.fillStyle='#663226';
      context.fillText(`底部安全区 ${safeBottom}px · 触区下限 44px`,width/2,height-2);
    }
    context.restore();
  }
  current = {id,width,height};
  stateSelect.value = id;
  sizeSelect.value = `${width},${height}`;
  window.jigsawDesign.metrics = metrics;
  window.jigsawDesign.current = current;
  status.textContent = `${state.title} · ${width} × ${height} · 设计分镜，非交互实装验收`;
  return metrics;
}

function actionFor(control, state = byId.get(current.id)) {
  const supplied = control.action ?? control.input;
  if (supplied && typeof supplied === 'object') return supplied;
  if (typeof supplied === 'string') return {type:supplied};
  const actions = {
    reference:{type:'open',overlay:'reference'}, menu:{type:'open',overlay:'menu'},
    'page-previous':{type:'page',page:state.page-1}, 'page-next':{type:'page',page:state.page+1},
    'teaching-skip':{type:'teaching-hide',skip:true}, 'save-retry':{type:'retry'},
  };
  return actions[control.id] ?? {type:control.id};
}
function matchesInput(actual, requested) {
  if (actual === requested) return true;
  if (!actual || !requested || typeof actual !== 'object' || typeof requested !== 'object') return false;
  return Object.keys(requested).every(key => matchesInput(actual[key], requested[key]));
}
function transitionFor(control, state = byId.get(current.id)) {
  if (!control || control.enabled === false) return null;
  const input = actionFor(control,state);
  const normalize = action => action.type==='teaching-hide'?{...action,skip:Boolean(action.skip)}:action;
  const matches = (state.transitions ?? []).filter(item => matchesInput(normalize(item.input),normalize(input)));
  // A missing page/selection parameter must never choose one arbitrary storyboard branch.
  return matches.length === 1 ? matches[0] : null;
}
function activateControl(id) {
  const control = (window.jigsawDesign.metrics.controls ?? []).find(item=>item.id===id);
  if (!control || control.enabled === false) return false;
  const transition = transitionFor(control);
  if (byId.has(transition?.to)) {
    renderState(transition.to,current.width,current.height);
    return true;
  }
  status.textContent = `${byId.get(current.id).title} · 这是静态设计状态；「${control.label ?? control.id}」没有对应的已绘制转移，请通过状态选择器查看其他分镜。`;
  return false;
}
window.jigsawDesign = {ready:false,renderState,activateControl,actionFor,transitionFor,metrics:null,states,groups,puzzles};
stateSelect.addEventListener('change', () => renderState(stateSelect.value, current.width, current.height));
sizeSelect.addEventListener('change', () => renderState(current.id, ...sizeSelect.value.split(',').map(Number)));
inspectInput.addEventListener('change', () => renderState(current.id, current.width, current.height));
canvas.addEventListener('click', event => {
  const rect = canvas.getBoundingClientRect();
  const x = event.clientX - rect.left, y = event.clientY - rect.top;
  const control = [...(window.jigsawDesign.metrics.controls ?? [])].reverse().find(c => c.enabled !== false && x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h);
  if (control) activateControl(control.id);
});

try {
  // Font loading is explicit so canvas measures the bundled font before its first render.
  const ownFont = new URL('assets/art/journal-source/play/star-chart-puzzle/ui/journal.ttf', root);
  const fallbackFont = new URL('assets/art/journal-source/play/packing/typography/packing-journal.ttf', root);
  const fontResponse = await fetch(ownFont, {method:'HEAD'});
  const fontURL = fontResponse.ok ? ownFont : fallbackFont;
  const font = new FontFace('jigsaw-journal', `url("${fontURL.href}")`);
  await font.load();
  document.fonts.add(font);
  await document.fonts.ready;
  assets = await loadAssets(root.href);
  renderState(query.get('state') ?? 'j04-initial', dimension(query.get('w'),390,280,1200), dimension(query.get('h'),844,480,2000));
  window.jigsawDesign.ready = true;
} catch (error) {
  window.jigsawDesign.error = String(error.stack ?? error);
  status.textContent = `设计预览加载失败：${error.message}`;
  console.error(error);
}
