// This template and the catalog are bundled together so the book works from file://.
export function renderBook(cards) {
  const data = cards.map(card => JSON.stringify(card).replaceAll('<', '\\u003c')).join(',\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>星际拼客 · 逐关设计</title>
<style>
*{box-sizing:border-box}
:root{--ink:#172f38;--sub:#536970;--line:#d8e0df;--sea:#056c69;--paper:#fbfbf7;--teal:#cfece5;--dark:#122f39;color:var(--ink);background:var(--paper);font:15px/1.72 system-ui,"PingFang SC","Microsoft YaHei",sans-serif}
body,h1,h2,h3,p{margin:0}
button,input,select{font:inherit;color:inherit}button,select{cursor:pointer}
button{background:none;border:0;padding:0}a{color:inherit;text-decoration:none}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible,summary:focus-visible{outline:3px solid #d39a40;outline-offset:3px}
header{background:var(--dark);color:#fff}
header>div,main{margin:auto;max-width:1320px;padding-inline:clamp(16px,4vw,62px)}
header>div,.row,nav,.head{display:flex;align-items:center;gap:12px}
header>div{min-height:68px}
header strong{letter-spacing:2px;font-size:18px}
header small{letter-spacing:1px;padding-left:14px;border-left:1px solid #5b777e;color:#d9ebe7}
#total{margin-left:auto;color:#b5d6d2;font-size:13px}
main{display:grid;grid-template-columns:238px minmax(0,1fr);gap:clamp(24px,4vw,62px);align-items:start}
aside{position:sticky;top:0;max-height:100vh;overflow:auto;padding:30px 22px 30px 0;border-right:1px solid var(--line);scrollbar-width:thin}
#search,select{border:1px solid #c2cecc;padding:9px 11px;border-radius:8px;width:100%;background:#fff;font-size:14px}
#search{margin-bottom:14px}select{display:none}
#stations a{display:flex;align-items:center;margin:2px 0;padding:9px 10px;gap:9px;font-weight:550;font-size:14px;border-radius:7px}
#stations i{font:600 13px ui-monospace,monospace;color:var(--sea);text-align:center;min-width:19px}
#stations small{font-weight:400;color:var(--sub);margin-left:auto}
#stations a:hover,#numbers a:hover,#results a:hover,nav a:hover{background:#e2eeeb}
#stations a[aria-current]{background:var(--teal);color:#004d4e}
#numbers{display:grid;grid-template-columns:repeat(6,1fr);gap:5px;margin-top:20px}
#numbers span{grid-column:1/-1;color:var(--sub);font-size:12px;padding-top:6px}
#numbers a{display:grid;place-items:center;min-height:30px;border-radius:6px;border:1px solid var(--line);font:500 13px ui-monospace,monospace;background:white}
#numbers a[aria-current]{background:var(--sea);color:white;border-color:var(--sea)}
#results a{display:block;padding:9px 7px;font-size:14px;border-bottom:1px solid var(--line)}
article{padding:34px 0 48px;min-width:0}
.head{justify-content:space-between;margin-bottom:10px}
#crumb{font-size:13px;color:var(--sea);font-weight:650;letter-spacing:.5px}
nav{gap:6px}nav a{font-size:14px;background:white;border:1px solid var(--line);border-radius:7px;padding:6px 12px;white-space:nowrap}
nav a[aria-disabled]{opacity:.4;pointer-events:none}
h1{font-size:clamp(26px,3vw,38px);line-height:1.38;letter-spacing:.02em}
#code{color:var(--sea);font-family:ui-monospace,monospace;font-weight:600;margin-right:14px}
#identity{font-size:13px;color:var(--sub);margin:7px 0 24px;overflow-wrap:anywhere}
.feature{display:grid;grid-template-columns:minmax(220px,1fr) minmax(230px,1.15fr);gap:clamp(22px,2.7vw,44px);align-items:start}
figure{margin:0;background:#173842;color:#f9f7e8;padding:20px;border-radius:14px}
figure h2{font-size:14px;font-weight:500;color:#b8d9d7;letter-spacing:2px}
#boards{display:flex;align-items:center;justify-content:center;gap:16px;flex-wrap:wrap;min-height:181px;padding:16px 0 18px}
#boards>div{text-align:center;max-width:100%}
#boards b{font-size:12px;color:#b8ded4}
.matrix{display:grid;gap:3px;max-width:100%;margin:auto}
.matrix span{display:grid;place-items:center;width:var(--size);height:var(--size);border:1px solid #537078;border-radius:5px;background:#234750;font:600 min(22px,calc(var(--size)*.57))/1 system-ui;color:#85a9ab}
.matrix .solid{color:#ffe3a2;background:#345762}
.matrix .path{background:#2c5159;color:#96e2d2}
.matrix .entry{background:#ffe0a1;color:#173842;border-color:#ffe0a1}
figure p{font-size:12px;color:#c9dcdd}
section h2,details h2{font-size:14px;color:var(--sea);margin:0 0 7px}
#focus{font-size:clamp(18px,1.6vw,22px);line-height:1.55;font-weight:620}
#goal,#progression,#challenge,#trap,#gesture,#rule{margin:4px 0 15px}
#rule{font-size:14px;color:var(--sub);margin-bottom:0}
.design{display:grid;grid-template-columns:1fr 1fr;column-gap:28px;border-block:1px solid var(--line);margin:26px 0 14px;padding:20px 0 5px}
.details{grid-column:1/-1}
details{border-bottom:1px solid var(--line);padding:13px 0}
summary{cursor:pointer;font-size:16px;font-weight:650;color:var(--ink)}
summary small{font-weight:400;color:var(--sub);font-size:12px;margin-left:9px}
ul,ol{padding:0 0 0 24px;font-variant-numeric:tabular-nums;margin:10px 0}
li{padding:3px 0;overflow-wrap:anywhere}li::marker{color:var(--sea);font-weight:600}
#hint{font-weight:600;color:var(--sea);margin:10px 0 4px}
#solution summary{color:#935512}
footer{color:var(--sub);font-size:12px;padding-top:24px;overflow-wrap:anywhere}
[hidden]{display:none!important}
@media(max-width:1040px){main{grid-template-columns:200px minmax(0,1fr);padding-inline:22px;gap:22px}aside{padding-right:12px}.feature{grid-template-columns:1fr 1.1fr}}
@media(max-width:910px){
main{display:block;padding-inline:18px}
aside{position:static;padding:16px 0 0;max-height:none;border:none}
#stations,#numbers{display:none}
#controls{display:flex;gap:10px}select{display:block;width:42%;min-width:110px}#search{margin:0;min-width:0}
#results{max-height:220px;overflow:auto}
article{padding-top:20px}
}
@media(max-width:650px){
header>div{min-height:56px;gap:8px}header strong{font-size:16px}header small{padding-left:8px}#total{display:none}
.feature,.design{display:flex;flex-direction:column;gap:0}.feature section{order:-1;margin-bottom:20px}
figure{width:100%;padding:16px}nav a{padding:6px 8px;font-size:13px}.head{gap:6px;align-items:center}#crumb{font-size:12px;letter-spacing:0}#identity{margin-bottom:16px}
.design{margin-top:18px}#boards{min-height:116px}#code{margin-right:8px}
}
@media print{aside,nav,header{display:none}main{display:block;padding:0}article{padding:0}details{break-inside:avoid}figure{print-color-adjust:exact}}
</style>
</head>
<body>
<header><div>
<svg width="34" height="34" viewBox="0 0 40 40" aria-hidden="true" fill="none">
<circle cx="20" cy="21" r="11" fill="#8ad4c2"/><ellipse cx="20" cy="21" rx="19" ry="5.4" transform="rotate(-28 20 21)" stroke="#f9d08b" stroke-width="2"/><path d="M29 2l1.6 4.4L35 8l-4.4 1.6L29 14l-1.6-4.4L23 8l4.4-1.6Z" fill="#ffe2ad"/>
</svg><strong>星际拼客</strong><small>逐关设计</small><span id="total"></span>
</div></header>
<main>
<aside>
<div id="controls"><input type="search" id="search" aria-label="搜索关号、关名或考点" placeholder="搜索关号、关名或考点"><select id="pick" aria-label="选择关卡"></select></div>
<div id="results" hidden></div><div id="stations"></div><div id="numbers"></div>
</aside>
<article id="invalid" hidden><h1>找不到这个关号</h1><p>请按客户端关号搜索，或<a href="#P01" style="text-decoration:underline">回到船舱第 1 关</a>。</p></article>
<article id="card">
<div class="head"><div id="crumb"></div><nav><a id="prev">‹ 上一关</a><a id="next">下一关 ›</a></nav></div>
<h1 aria-live="polite"><span id="code"></span><span id="title"></span></h1>
<p id="identity"></p>
<div class="feature">
<figure><h2>开局示意</h2><div id="boards"></div><p id="legend"></p></figure>
<section><h2>核心发现</h2><p id="focus"></p><h2 style="margin-top:18px">通关条件</h2><p id="goal"></p><p id="rule"></p></section>
</div>
<div class="design">
<section><h2>难度判断</h2><p id="challenge"></p></section>
<section><h2>关卡递进</h2><p id="progression"></p></section>
<section class="details"><h2>误区与恢复</h2><p id="trap"></p></section>
</div>
<details id="layoutPanel"><summary>初始布局与限制</summary><ul id="layout"></ul></details>
<details open><summary>提示与演示<small id="count"></small></summary><p id="hint"></p><p id="gesture"></p></details>
<details id="solution"><summary>展开参考解<small>含剧透，仅展示一种可行解法</small></summary><ol id="steps"></ol></details>
<footer>难度与递进为策划解读，未经真人标定。提示按正式版规则列出，试玩包可有独立免费额度。<br><span id="source"></span></footer>
</article>
</main>
<script id="data" type="application/json">[${data}]</script>
<script>(${start.toString()})();</script>
</body>
</html>
`;
}

function start() {
  const $ = id => document.getElementById(id);
  const cards = JSON.parse($('data').textContent);
  const byCode = new Map(cards.map(c => [c.code,c]));
  const make = (tag, parent, text = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  const link = (parent, c, name) => {
    const el = make('a', parent, name);
    el.href = '#' + c.code;
    el.title = c.code + ' ' + c.title;
    return el;
  };
  const groups = new Map();
  for (const c of cards) {
    if (!groups.has(c.station)) groups.set(c.station, []);
    groups.get(c.station).push(c);
  }
  $('total').textContent = `${groups.size} 个玩法　/　${cards.length} 关　/　大厅开放 ${cards.filter(c=>!c.hidden).length} 关`;
  for (const [name, group] of groups) {
    const options = make('optgroup',$('pick'));
    options.label = name + (group[0].hidden ? '（隐藏）' : '');
    for (const c of group) make('option', options, c.code + ' ' + c.title).value = c.code;
    const a = link($('stations'),group[0],'');
    make('i',a,group[0].code[0]);
    make('span',a,name);
    make('small',a,(group[0].hidden ? '隐藏 · ' : '') + group.length);
  }
  function search() {
    const q = $('search').value.toLowerCase().trim();
    $('results').replaceChildren();
    $('results').hidden = !q;
    $('stations').hidden = $('numbers').hidden = !!q;
    if (!q) return;
    for (const c of cards) {
      const words = [c.code,c.station,c.title,c.focus,c.challenge,c.progression,c.trap,c.rule];
      if (words.join(' ').toLowerCase().includes(q)) link($('results'), c, c.code + '　' + c.title);
    }
    if (!$('results').childElementCount) make('p',$('results'),'未找到关卡，请换个关键词。');
  }
  function clearSearch() {
    $('search').value = '';
    search();
  }
  $('search').oninput = search;
  $('search').onkeydown = e => {
    if (e.key === 'Enter') $('results').querySelector('a')?.click();
    if (e.key === 'Escape') clearSearch();
  };
  $('results').onclick = e => { if (e.target.closest('a')) clearSearch(); };
  $('pick').onchange = () => { clearSearch(); location.hash = $('pick').value; };
  function draw(c) {
    $('boards').replaceChildren();
    const multi = c.grids.length > 1;
    const available = $('boards').clientWidth;
    c.grids.forEach((grid, i) => {
      const outer = make('div',$('boards'));
      if (multi) make('b',outer,c.labels[i]);
      const el = make('div',outer);
      el.className = 'matrix';
      const w = grid[0].length;
      const tile = Math.floor((available+3)/w)-3;
      const cap = c.code[0] === 'S' ? Math.min(25,Math.floor((available-50)/9)-3) : 42;
      el.style.setProperty('--size', Math.max(14, Math.min(cap,tile)) + 'px');
      el.style.gridTemplateColumns = 'repeat(' + w + ',1fr)';
      for (const row of grid) for (const cell of row) {
        const tile = make('span',el,cell);
        if ('①②③出定'.includes(cell)) tile.className = 'entry';
        else if (cell !== '·') tile.className = /[A-I0-9停×]/.test(cell) ? 'solid' : 'path';
      }
    });
  }
  const active = () => location.hash ? byCode.get(location.hash.slice(1).toUpperCase()) : cards[0];
  function show() {
    const c = active();
    clearSearch();
    $('card').hidden = !c;
    $('invalid').hidden = !!c;
    if (!c) {
      document.title = '关号不存在 · 星际拼客';
      $('pick').selectedIndex = -1;
      $('numbers').replaceChildren();
      for (const a of $('stations').children) a.removeAttribute('aria-current');
      return;
    }
    const group = groups.get(c.station);
    const index = group.indexOf(c);
    document.title = c.code + ' ' + c.title + ' · 星际拼客';
    $('pick').value = c.code;
    for (const a of $('stations').children) {
      if (a.hash[1] === c.code[0]) a.setAttribute('aria-current','true');
      else a.removeAttribute('aria-current');
    }
    $('numbers').replaceChildren();
    let chapter;
    for (const level of group) {
      if (chapter !== level.chapter) make('span',$('numbers'),'第 ' + (chapter=level.chapter) + ' 章');
      const a = link($('numbers'),level,level.code.slice(1));
      if (level === c) a.setAttribute('aria-current','page');
    }
    for (const [id,level] of [['prev',group[index-1]],['next',group[index+1]]]) {
      if (level) $(id).removeAttribute('aria-disabled');
      else $(id).setAttribute('aria-disabled','true');
      if (level) $(id).href = '#' + level.code;
      else $(id).removeAttribute('href');
    }
    $('crumb').textContent = c.station + ' / 第 ' + c.chapter + ' 章' + (c.hidden ? ' / 大厅隐藏' : '');
    for (const k of ['code','title','focus','goal','rule','challenge','progression','trap','gesture','legend','hint']) {
      $(k).textContent = c[k];
    }
    $('identity').textContent = [c.key, '原题 ' + c.source, c.saveId && 'saveId ' + c.saveId,
      c.revision && '题面版本 ' + c.revision].filter(Boolean).join('　·　');
    $('source').textContent = 'Godot 4.7.2　/　' + c.asset + '.tres　/　SHA-256 ' + c.fingerprint.slice(0,12);
    $('count').textContent = c.budget ? c.steps + ' 个' + c.unit + ' · 上限 ' + c.budget.limit + ' 次' : '本地免费';
    $('solution').open = false;
    for (const [id,values] of [['layout',c.layout],['steps',c.solution]]) {
      $(id).replaceChildren();
      for (const text of values) make('li',$(id),text);
    }
    draw(c);
    window.scrollTo(0,0);
  }
  window.addEventListener('resize', () => { if (active()) draw(active()); });
  window.addEventListener('hashchange', show);
  show();
}
