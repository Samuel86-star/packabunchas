import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {crewPose} from './crew-pose.js';
import {dockFrame} from './motion.js';
const root=process.cwd(),path='assets/art/journal-source/home/handmade/working-dock/hero/';
const life='assets/art/journal-source/home/handmade/working-dock/life/';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8774/'+life+'mint.png');
 const output=await page.evaluate(async({path,life})=>{
  const surface=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const load=async url=>{const i=new Image();i.src='/'+url;await i.decode();return i;};
  const [sheet,blank,mint,peach,mintClosed,peachClosed,packing,packingClean]=await Promise.all([path+'source/attachments.png',path+'source/crew-blank.png',life+'mint.png',life+'peach.png',life+'mint-eyes.png',life+'peach-eyes.png',life+'plates/packing-preview.png',path+'source/packing-clean.png'].map(load));
  const result={},sprites={},records={};
  function save(name,c){result[name+'.png']=c.toDataURL().split(',')[1];sprites[name]=c;records[name]={size:[c.width,c.height]};}
  function trim(x,y,w,h,name,targetWidth){
   const c=surface(w,h),b=c.getContext('2d');b.drawImage(sheet,x,y,w,h,0,0,w,h);const p=b.getImageData(0,0,w,h).data;
   let x0=w,y0=h,x1=0,y1=0;for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(p[(yy*w+xx)*4+3]>20){x0=Math.min(x0,xx);y0=Math.min(y0,yy);x1=Math.max(x1,xx);y1=Math.max(y1,yy);}
   const out=surface(targetWidth,Math.round((y1-y0+1)/(x1-x0+1)*targetWidth));out.getContext('2d').drawImage(c,x0,y0,x1-x0+1,y1-y0+1,0,0,out.width,out.height);save(name,out);records[name].source=[x+x0,y+y0,x1-x0+1,y1-y0+1];
  }
  trim(0,0,Math.floor(sheet.width/2),Math.floor(sheet.height*.54),'mint-hand',37);
  trim(Math.floor(sheet.width/2),0,Math.ceil(sheet.width/2),Math.floor(sheet.height*.54),'peach-hand',34);
  trim(0,Math.floor(sheet.height*.54),sheet.width,Math.ceil(sheet.height*.46),'continue-tag',300);
  const previewMask=new Path2D('M248 23 Q247 11 262 10 L304 10 Q319 10 320 26 L319 69 Q318 84 304 84 L263 84 Q246 83 247 68 Z');
  const partner=surface(84,88),bp=partner.getContext('2d');bp.translate(-240,-4);bp.clip(previewMask);bp.drawImage(packing,0,0);save('packing-partner',partner);
  const under=surface(84,88),up=under.getContext('2d');up.drawImage(packingClean,packingClean.width*.77,packingClean.height*.13,packingClean.width*.20,packingClean.height*.72,0,0,84,88);
  const crop=surface(326,96),cb=crop.getContext('2d');cb.drawImage(packing,0,0);const target=cb.getImageData(237,10,6,65).data,patch=up.getImageData(0,0,84,88),mean=[0,0,0],sample=[0,0,0];
  for(let i=0;i<target.length;i+=4)for(let k=0;k<3;k++)mean[k]+=target[i+k]/(target.length/4);
  for(let y=0;y<65;y++)for(let x=0;x<6;x++)for(let k=0;k<3;k++)sample[k]+=patch.data[(y*84+x)*4+k]/390;
  for(let y=0;y<88;y++)for(let x=0;x<84;x++){const i=(y*84+x)*4;for(let k=0;k<3;k++)patch.data[i+k]=Math.min(255,patch.data[i+k]*mean[k]/Math.max(1,sample[k]));patch.data[i+3]=255*Math.min(1,Math.min(x,y,83-x,87-y)/4);}
  up.putImageData(patch,0,0);save('packing-underpaint',under);
  for(const [id,body,closed,origin,face,eye]of [
   ['mint',mint,mintClosed,[322,967],[334,984,51,37],[336,990]],
   ['peach',peach,peachClosed,[408,986],[419,1001,43,35],[421,1007]]]){
   const [ox,oy]=origin,[fx,fy,fw,fh]=face;
   // Only the feature area uses the generated blank cloth. Every silhouette,
   // seam, cuff and original body pixel outside it remains the accepted cut.
   const base=surface(body.width,body.height),b=base.getContext('2d');b.drawImage(body,0,0);
   const fabric=surface(fw,fh),f=fabric.getContext('2d');f.drawImage(blank,(fx-300)/250*blank.width,(fy-930)/150*blank.height,fw/250*blank.width,fh/150*blank.height,0,0,fw,fh);
   // Feather two pixels into the unchanged textile, not into the silhouette.
   const pix=f.getImageData(0,0,fw,fh);for(let y=0;y<fh;y++)for(let x=0;x<fw;x++)pix.data[(y*fw+x)*4+3]=255*Math.min(1,Math.min(x,y,fw-1-x,fh-1-y)/2);f.putImageData(pix,0,0);b.drawImage(fabric,fx-ox,fy-oy);save(id+'-body',base);
   const features=surface(fw,fh),g=features.getContext('2d');g.drawImage(body,fx-ox,fy-oy,fw,fh,0,0,fw,fh);
   // Elliptical feature islands keep their original painted antialiasing.
   const mask=surface(fw,fh),m=mask.getContext('2d');
   const islands=id==='mint'?[[9,13,6,7],[37,14,6,7],[23,22,11,7],[5,23,7,5],[42,24,7,5]]:[[8,13,5,6],[31,14,5,6],[20,21,10,6],[4,23,6,5],[35,24,6,5]];
   for(const [x,y,rx,ry]of islands){m.beginPath();m.ellipse(x,y,rx,ry,0,0,Math.PI*2);m.fill();}
   g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0);save(id+'-face',features);
   const happy=surface(fw,fh),h=happy.getContext('2d');h.drawImage(features,0,0);h.drawImage(closed,eye[0]-fx,eye[1]-fy);save(id+'-happy',happy);
   records[id+'-body'].origin=origin;records[id+'-face'].origin=[fx,fy];records[id+'-happy'].origin=[fx,fy];
  }
  const atlas=surface(512,256),a=atlas.getContext('2d');let x=2,y=2,row=0;
  const placements={};for(const [name,s]of Object.entries(sprites))if(name!=='continue-tag'&&!name.startsWith('packing-')){
   if(x+s.width>510){x=2;y+=row+4;row=0;}a.drawImage(s,x,y);placements[name]=[x,y,s.width,s.height];x+=s.width+4;row=Math.max(row,s.height);
  }
  result['companions.png']=atlas.toDataURL().split(',')[1];
  return {images:result,records,placements};
 },{path,life});
 await mkdir(resolve(root,path),{recursive:true});
 for(const [name,data]of Object.entries(output.images))await writeFile(resolve(root,path,name),Buffer.from(data,'base64'));
 await writeFile(resolve(root,path,'source/cuts.json'),JSON.stringify(output.records,null,2)+'\n');
 const rig={skeleton:{spine:'4.2.00',images:'./',width:200,height:130},bones:[{name:'root'}],slots:[],skins:[{name:'default',attachments:{}}],animations:{}};
 let atlas='companions.png\nsize: 512,256\nfilter: Linear,Linear\npma: false\n';
 for(const [name,[x,y,w,h]]of Object.entries(output.placements))atlas+=`${name}\n  bounds: ${x},${y},${w},${h}\n`;
 function slot(name,bone,attachment,def=true){rig.slots.push({name,bone,...(def?{attachment:name}:{})});rig.skins[0].attachments[name]={[name]:{type:'region',path:name,...attachment}};}
 for(const [id,px,py,handX,handY]of [['mint',363,1037,34,32],['peach',446,1049,-32,29]]){
  rig.bones.push({name:id,parent:'root',x:px,y:-py},{name:id+'-gaze',parent:id},{name:id+'-hand',parent:id,x:handX,y:handY});
  const [hw,hh]=output.records[id+'-hand'].size;
  // The sprite points up-right. Its cuff, at the lower-left, is the hinge.
  slot(id+'-hand',id+'-hand',{x:hw*.32,y:hh*.32,width:hw,height:hh});
  for(const suffix of ['body','face','happy']){
   const name=id+'-'+suffix,{size:[w,h],origin:[x,y]}=output.records[name];
   slot(name,suffix==='body'?id:id+'-gaze',{x:x+w/2-px,y:py-y-h/2,width:w,height:h},suffix!=='happy');
  }
 }
 for(const [id,angle]of [['mint',-105],['peach',105]]){
  const bone=rig.bones.find(b=>b.name===id+'-hand');bone.rotation=angle;if(id==='peach')bone.scaleX=-1;
 }
 for(const name of ['work-response','friend-wave']){
  const duration=name==='work-response'?3.45:2,bones={},slots={};
  let previousHappy;
  for(let tick=0;tick<=Math.ceil(duration*30);tick++){
   const time=Math.min(duration,tick/30),state=dockFrame(name==='work-response'?.55+time:24.5+time,'first');
   const poses=crewPose(state);
   const happy=state.blink||state.joy>.5;
   if(happy!==previousHappy){for(const id of ['mint','peach'])for(const suffix of ['face','happy']){
    const slot=id+'-'+suffix,key=slots[slot]??={attachment:[]};key.attachment.push({time,name:(suffix==='happy'?happy:!happy)?slot:null});
   }previousHappy=happy;}
   for(const [id,p]of Object.entries(poses)){
    const bone=rig.bones.find(b=>b.name===id),keys=bones[id]??={};
    if(p.rotation!==undefined)(keys.rotate??=[]).push({time,value:p.rotation-(bone.rotation??0)});
    if(p.x!==undefined||p.y!==undefined)(keys.translate??=[]).push({time,x:p.x??0,y:p.y??0});
    if(p.scaleX!==undefined||p.scaleY!==undefined)(keys.scale??=[]).push({time,x:(p.scaleX??1)/(bone.scaleX??1),y:p.scaleY??1});
   }
  }
  rig.animations[name]={bones,slots};
 }
 await writeFile(resolve(root,path,'companions.json'),JSON.stringify(rig,null,2)+'\n');await writeFile(resolve(root,path,'companions.atlas'),atlas);
 const assets=[];for(const name of [...Object.keys(output.images),'companions.json','companions.atlas','source/cuts.json','source/prompts.json','source/attachments.png','source/crew-blank.png','source/crew-reference.png','source/packing-clean.png','source/packing-clean.prompt.txt',...['servo','joint','confirm','rail','cloth'].map(id=>'audio/'+id+'.wav')]){
  const data=await readFile(resolve(root,path,name));assets.push({file:name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
 }
 await writeFile(resolve(root,path,'manifest.json'),JSON.stringify({purpose:'Handmade dock expressive crew and physical continuation tag',tool:'built-in imagegen, Canvas cuts, official Spine 4.2 runtime',assets},null,2)+'\n');
 console.log(JSON.stringify({assets:assets.length,cuts:output.records}));
}finally{await browser.close();}
