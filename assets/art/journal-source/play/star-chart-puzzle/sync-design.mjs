// Generate design fixtures and the current source inventory without altering review evidence.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {puzzles,states,groups,projectState,DATA_VERSION} from './design-data.mjs';
import {layout} from './render.mjs';
const root=fileURLToPath(new URL('../../../../../',import.meta.url));
const src='assets/art/journal-source/play/star-chart-puzzle',doc='docs/game-design/gameplay/star-chart-puzzle';
const hash=b=>createHash('sha256').update(b).digest('hex');
async function info(file){const b=await fs.readFile(root+file),r={file,bytes:b.length,sha256:hash(b)};if(file.endsWith('.png'))Object.assign(r,{width:b.readUInt32BE(16),height:b.readUInt32BE(20)});return r;}
const tool='demo/tools/star-chart-art-review';
const refresh=process.argv.includes('--source');
const output=await fs.mkdtemp(path.join(os.tmpdir(),'star-chart-design-fixtures-'));
const write=(file,data)=>fs.writeFile(path.join(output,file),JSON.stringify(data,null,2)+'\n');
const cut={kind:'representative-design-cuts-not-production-pack',version:DATA_VERSION,sourcePaintings:[],edgeConvention:'+1 outward / -1 inward / 0 straight; CW top-right-bottom-left; normalized seam in render.mjs:piecePath',puzzles:{}};
for(const p of Object.values(puzzles)){
  const image=await info(`${src}/${p.image}`);cut.sourcePaintings.push(image);
  cut.puzzles[p.id]={...p,sourceSha256:image.sha256,pieces:p.pieces.map(v=>({...v,sourceCell:{x:v.col*image.width/p.cols,y:v.row*image.height/p.rows,w:image.width/p.cols,h:image.height/p.rows},coordinateMeaning:'unrotated cell bounding rectangle; tabs include neighbouring pixels from same painting',preset:p.preset.includes(v.id)}))};
}
await write('cut-config.json',cut);
await write('state-table.json',{kind:'design-state-replay',version:DATA_VERSION,puzzles,groups,states:states.map(s=>({...s,derived:projectState(s)}))});
const spec={kind:'deterministic-responsive-design-specification',title:'拼合星图',master:`${doc}/ui-art/traditional.png`,state:'J04 第23关；上两行6片预置；6/12；候选第1/2页；无选择、无撤销历史',sizeMode:'independent-native-layout',targets:[[320,568],[390,844],[430,932]],deviceRun:false,userArtApproval:false,scope:'代表题设计图册；不是22关生产包或运行截图',contract:`${doc}/planning/interaction-contract.md`,regionsByViewport:{},rules:{navigation:'左上返回与菜单；游玩中底部无返回行。四工具单排靠安全区。',tray:'各尺寸固定容器、单排3片；固定乱序过滤已放后压紧补位；分页位于容器内部。',undo:'J04只能6→7→6，成功落位前完整快照，旋转不增加历史。',hints:'观察→关系→动作，主动逐层；跨页先定位，失效清空不代做。',completion:'自动完成；完成反馈中才出现主动返回航线。'},notes:['J04/J07/J21使用各自固定净图与切分；J01/J03为首教示例。','同题三尺寸是独立布局，未执行实体手机或正式运行验证。'],limits:['整套用户美术认可待定。','正式22题生产、真实触控与持久化、设备性能属于后续研发验收。']};
for(const [w,h] of spec.targets)spec.regionsByViewport[`${w}x${h}`]=Object.fromEntries(['J04','J21'].map(id=>[id,layout(w,h,puzzles[id])]));
await write('spec.json',spec);
// Concept provenance belongs to the art delivery, never to the state renderer.
const files=['j01.png','j03.png','j04.png','j07.png','j21.png','ui-reference.png','generation-prompts.json','cut-config.json','design-data.mjs','design-validation.mjs','render.mjs','ui/journal.ttf','ui/font-source.json','prepare-font.py','sync-design.mjs'];
const inventory={kind:'design-representative-sources',notProductionPack:true,approval:'Awaiting user art review; execution authorization is not art approval.',generator:'built-in imagegen; prompts in generation-prompts.json',files:await Promise.all(files.map(f=>info(`${src}/${f}`))),reused:await Promise.all(['assets/art/journal-source/play/handmade/watercolor-sky.png','demo/assets/packing/ui/paper-panel.png','demo/assets/packing/ui/pocket-panel.png','demo/assets/packing/ui/leather-button.png','assets/art/journal-source/play/packing/draw.mjs','assets/fonts/OFL.txt'].map(info))};

const cutEntry=inventory.files.find(file=>file.file===`${src}/cut-config.json`);
const cutBytes=await fs.readFile(path.join(output,'cut-config.json'));
Object.assign(cutEntry,{bytes:cutBytes.length,sha256:hash(cutBytes)});
await write('source-manifest.json',inventory);
if(refresh){
 for(const [file,directory] of [['cut-config.json',src],['state-table.json',tool],['spec.json',tool],['source-manifest.json',src]]){
  await fs.copyFile(path.join(output,file),path.join(root,directory,file));
 }
}
console.log(JSON.stringify({output,states:states.length,sourceUpdated:refresh}));
