import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHomeLobbyView} from '../journal-home-view.js';
import {PACKING_CAMPAIGN as catalog} from '../packing-campaign.js';
import {freshSave} from '../storage.js';
import {newAttempt} from '../core.js';
import {fontCodepoints} from '../../assets/art/resource-budget.mjs';
import {pageResourceIds} from '../resource-loading.js';

test('every actual lobby title, preview and protected-state line exists in the bundled font',()=>{
 const supported=fontCodepoints(readFileSync(new URL('../../assets/fonts/star-journal.ttf',import.meta.url)));
 // Migration, compare-and-write conflicts and readback errors may reach the
 // home warning card too, beyond the two browser failure fixtures.
 const saveFeedback=readFileSync(new URL('../packing-storage.js',import.meta.url),'utf8');
 for(const c of saveFeedback.match(/[\u4e00-\u9fff]/g)??[])assert(supported.has(c.codePointAt(0)),`Missing save feedback glyph ${c}`);
 const ctx=new Proxy({measureText:value=>({width:[...value].length*8})},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const view=createHomeLobbyView({context:ctx,art:{},catalog,viewport:()=>({width:390,height:844,scale:1,offsetX:0,offsetY:0,logicalHeight:844}),font:()=> 'Star Journal'});
 for(const id of [...catalog.levels.map(l=>l.id),null]){
  const save=freshSave(catalog);save.current=id?newAttempt(catalog.levels[id-1]):null;
  if(!id)for(const level of catalog.levels)save.cleared[level.id]=true;
  for(const saveWarning of ['', '保存暂不可用，请勿关闭页面','存档无法安全读取或迁移；原记录保留，尚未写入']){
   const before=JSON.stringify(save),buttons=[],metrics=view.draw({save,hasStarted:true,saveWarning,reduced:true},b=>buttons.push(b));
   for(const {text}of metrics.texts)for(const c of text)assert(supported.has(c.codePointAt(0)),`Missing glyph ${c} in actual P${id} lobby text: ${text}`);
   assert.equal(JSON.stringify(save),before,'rendering the story never writes progress');
   assert.deepEqual(buttons.map(b=>b.id),['menu','home-continue','home-route','home-friends','home-album']);
  }
 }
});

test('lobby-only navigation art does not increase puzzle resident resources',()=>{
 assert(pageResourceIds({mode:'home'},catalog).includes('journal-home-icons'));
 assert(!pageResourceIds({mode:'play'},catalog).includes('journal-home-icons'));
});

for(const [width,height] of [[390,844],[320,568]])test(`CTA follows the two-line master and teaser markers stay read-only at ${width}×${height}`,()=>{
 const ctx=new Proxy({font:'',measureText(value){
  const size=Number(this.font.match(/([\d.]+)px/)?.[1]??16);
  return {width:[...value].length*size*.62,actualBoundingBoxLeft:0,actualBoundingBoxRight:[...value].length*size*.62,actualBoundingBoxAscent:size*.76,actualBoundingBoxDescent:size*.08};
 }},{get:(o,k)=>o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 const scale=Math.min(width/390,height/660),v={width,height,scale,offsetX:(width-390*scale)/2,offsetY:0,logicalHeight:height/scale};
 const view=createHomeLobbyView({context:ctx,art:{},catalog,viewport:()=>v,font:()=> 'Star Journal'});
 const save=freshSave(catalog);save.current=newAttempt(catalog.levels[23]);
 const buttons=[],m=view.draw({save,hasStarted:true,reduced:true},b=>buttons.push(b));
 const primary=m.layout.primary,lines=m.texts.filter(t=>t.y>=primary.y&&t.y+t.h<=primary.y+primary.h);
 assert.deepEqual(lines.map(t=>t.text),['继续第 24 关','船舱拼装']);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-8,`${a} ~= ${b}`);
 near((lines[0].y+lines[1].y+lines[1].h)/2,primary.y+primary.h/2);
 for(const line of lines)near(line.x+line.w/2,primary.x+primary.w/2);
 assert.equal(m.teaserDots.length,5);assert.deepEqual(m.teaserDots.map(dot=>dot.active),[true,false,false,false,false]);
 const teaser=m.layout.teaser;
 for(const dot of m.teaserDots){
  assert(dot.x-dot.radius>teaser.x&&dot.x+dot.radius<teaser.x+teaser.w);
  assert(dot.y-dot.radius>teaser.y&&dot.y+dot.radius<teaser.y+teaser.h);
 }
 assert(m.texts.some(t=>t.text==='第 25 关 · 船舱拼装'));
 assert(!m.texts.some(t=>t.text.includes('回声星')||t.text.includes('星环星')));
 assert.deepEqual(buttons.map(b=>b.id),['menu','home-continue','home-route','home-friends','home-album']);
 const protectedMetrics=view.draw({save,hasStarted:true,reduced:true,saveWarning:'保存暂不可用，请勿关闭页面'},()=>{});
 assert.equal(protectedMetrics.teaserDots.length,0,'warning paper reserves its space for the actual save message');
});
