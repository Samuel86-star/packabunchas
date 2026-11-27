import assert from 'node:assert/strict';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const root=process.env.DOCK_PREVIEW_URL??'http://127.0.0.1:8774/demo/tools/working-dock-lobby/';
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try {
 const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'no-preference'});
 await page.goto(root+'?view=stage&size=390&state=first&at=0');
 await page.waitForSelector('#stage[data-ready=true]');
 const audit=await page.evaluate(()=>{
  const canvas=document.querySelector('canvas');
  const context=canvas.getContext('2d');
  const seek=document.querySelector('#time');
  const scale=canvas.width/941;
  const pad=(canvas.height-1672*scale)*.43;
  const move=t=>{
   seek.value=t;
   seek.dispatchEvent(new Event('input',{bubbles:true}));
  };
  const sample=([x,y,w,h])=>context.getImageData(
    Math.round(x*scale), Math.round(y*scale+pad), Math.round(w*scale), Math.round(h*scale)).data;
  const count=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n;};
  const targets={
   upperHull:[344,785,111,26], lowerHull:[347,867,133,45], farHull:[242,810,143,90],
   wrist:[396,815,75,52], water:[761,984,88,127], pool:[292,1510,321,145],
   dock:[532,1460,300,20], sky:[424,21,231,240], edge:[110,1066,370,22],
  };
  const group=()=>Object.fromEntries(Object.entries(targets).map(([k,r])=>[k,sample(r)]));
  move(.31);
  const original=group();
  move(.50);
  const acted=group();
  const hull=Object.fromEntries(Object.keys(targets).slice(0,4).map(k=>[k,count(original[k],acted[k])]));
  move(4.12);
  const travelled=group();
  const environmental=Object.fromEntries(['water','pool','sky','edge'].map(k=>[k,count(original[k],travelled[k])]));
  const dock=count(original.dock,travelled.dock);
  const poolColor=[...sample([365,1568,1,1])].slice(0,3);
  const reduced=document.querySelector('#reduce');
  reduced.checked=true;
  reduced.dispatchEvent(new Event('change',{bubbles:true}));
  move(.76);
  const reduced1=canvas.toDataURL();
  move(8.23);
  const reduced2=canvas.toDataURL();
  return {hull,environmental,dock,poolColor,reducedStill:reduced1===reduced2};
 });
 assert.equal(audit.hull.upperHull,0,'Upper hull is fixed');
 assert.equal(audit.hull.lowerHull,0,'Lower tail and hatch stay fixed');
 assert.equal(audit.hull.farHull,0,'Fuselage remains fixed');
 assert(audit.hull.wrist>20,'The socket still turns visibly');
 for(const [area,count] of Object.entries(audit.environmental))assert(count>50,area+' changes in flight');
 assert.equal(audit.dock,0,'The raised platform stays still above the basin');
 assert(audit.poolColor[2]>audit.poolColor[0]+10,'The foreground reads as a blue water basin');
 assert(audit.reducedStill,'Reduced motion keeps one still frame');
 console.log(JSON.stringify(audit));
  await page.goto(root+'?view=stage&size=390&state=return&at=5');
  await page.waitForSelector('#stage[data-ready=true]');
  const idle=await page.evaluate(()=>{
   const canvas=document.querySelector('canvas');
   const context=canvas.getContext('2d');
   const slider=document.querySelector('#time');
   const stage=document.querySelector('#stage');
   const scale=canvas.width/941;
   const top=(canvas.height-1672*scale)*.43;
   const snapshots=[
    [123,318,230,126],[597,348,237,102],[654,635,238,113],[124,1096,336,132],
    [573,1230,291,126],[618,1400,191,29],[570,1205,274,16],
   ].map(([x,y,w,h])=>()=>context.getImageData(
    Math.round(x*scale),Math.round(top+y*scale),Math.round(w*scale),Math.round(h*scale)).data);
   const seek=seconds=>{
    slider.value=seconds;
    slider.dispatchEvent(new Event('input',{bubbles:true}));
   };
   const still=snapshots.map(take=>take());
   const zones=[[439,55,218,153],[270,1490,385,160]];
   const environment=()=>zones.map(([x,y,w,h])=>context.getImageData(
    Math.round(x*scale),Math.round(top+y*scale),Math.round(w*scale),Math.round(h*scale)).data);
   const resting=environment();
   seek(6.6);
   const earlyMotion=environment().map((area,i)=>area.some((value,j)=>value!==resting[i][j]));
   const comparisons=[];
   for(const time of [6.6,8.63,11.82,24.28,40.99]) {
    seek(time);
    comparisons.push(snapshots.every((take,i)=>take().every((value,j)=>value===still[i][j])));
   }
   seek(11.82);
   return {comparisons,earlyMotion,distantCart:stage.dataset.distantCart,focus:stage.dataset.focus};
  });
  assert.deepEqual(idle.comparisons,[true,true,true,true,true],'Entry art stays fixed during the idle cues');
  assert.deepEqual(idle.earlyMotion,[true,true],'Sky and water move during the first seconds of idle');
  assert(idle.distantCart,'The distant cart runs inside the idle window');
  assert.equal(idle.focus,'convoy');
  console.log(JSON.stringify(idle));
}finally{await browser.close();}
