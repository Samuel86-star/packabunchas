import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {crewPose} from '../working-dock-hero/crew-pose.js';
import {transitFrame,transitStart,TRANSIT_DURATION} from './motion.js';
const root=process.cwd(),path='assets/art/journal-source/home/handmade/working-dock/transit/';
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try{
 const page=await browser.newPage();await page.goto('http://127.0.0.1:8774/docs/review/home/legacy-art/lobby-first-visit.png');
 const files=await page.evaluate(async path=>{
  const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
  const load=async name=>{const i=new Image();i.src='/'+name;await i.decode();return i;};
  const env='assets/art/journal-source/home/handmade/working-dock/environment/';
  const [planet,opening,foreground]=await Promise.all([path+'source/distant-planet.png',env+'sky-openings.png',env+'sky-foreground.png'].map(load));
  const out={},save=(name,c)=>out[name]=c.toDataURL().split(',')[1];
  const p=make(planet.width,planet.height),pb=p.getContext('2d');pb.drawImage(planet,0,0);const pixels=pb.getImageData(0,0,p.width,p.height).data;
  let x0=p.width,y0=p.height,x1=0,y1=0;for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++)if(pixels[(y*p.width+x)*4+3]>3){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  const sprite=make(256,Math.round((y1-y0+1)/(x1-x0+1)*256));sprite.getContext('2d').drawImage(planet,x0,y0,x1-x0+1,y1-y0+1,0,0,sprite.width,sprite.height);const sb=sprite.getContext('2d');sb.globalCompositeOperation='source-atop';sb.fillStyle='rgba(29,42,72,.30)';sb.fillRect(0,0,sprite.width,sprite.height);save('distant-planet.png',sprite);
  const mask=make(941,535),m=mask.getContext('2d',{willReadFrequently:true});m.drawImage(opening,0,0);m.globalCompositeOperation='destination-out';m.drawImage(foreground,0,0);save('window-mask.png',mask);
  const a=m.getImageData(0,0,941,535).data,f=make(941,535),fb=f.getContext('2d');fb.drawImage(foreground,0,0);const fg=fb.getImageData(0,0,941,535).data;
  // Preserve the painted surfaces. Reconstruct only the crescent hidden
  // behind the observatory with cloth-like brush texture from its own disk.
  const painted=await load(env+'sky-reference.png');
  const diskCuts=[['port-moon.png',447,333,22.4],['port-planet.png',837,143,54]];
  for(const [name,x,y,r] of diskCuts){
   const size=Math.ceil(r)*2+2,center=size/2,c=make(size,size),b=c.getContext('2d');
   b.drawImage(painted,center-x,center-y);
   if(name==='port-planet.png'){
    const pixels=b.getImageData(0,0,size,size),original=pixels.data.slice();
    for(let j=center;j<size;j++)for(let i=0;i<size;i++){
     const pos=(j*size+i)*4,shadow=(2*center-1-j)*size*4+i*4;
     const sx=x+i-center,sy=y+j-center;
     // Roof follows a curved diagonal. Feather inside the clean hemisphere.
     const roof=160+.33*(885-sx)+.002*(885-sx)**2;
     const mix=Math.max(0,Math.min(1,(sy-roof+9)/6));
     for(let ch=0;ch<3;ch++)pixels.data[pos+ch]=(1-mix)*original[pos+ch]+mix*.87*original[shadow+ch];
    }
    b.putImageData(pixels,0,0);
   }
   const alpha=make(size,size),ab=alpha.getContext('2d');
   ab.beginPath();ab.arc(center,center,r,0,Math.PI*2);ab.fill();
   b.globalCompositeOperation='destination-in';b.drawImage(alpha,0,0);save(name,c);
  }
  const mini=await load(path+'../hero/packing-partner.png');
  const cloth=make(mini.width,mini.height),cb=cloth.getContext('2d');
  cb.drawImage(mini,0,0);
  const eyes=make(mini.width,mini.height),eb=eyes.getContext('2d');
  for(const x of [29,61]){
   cb.save();cb.beginPath();cb.ellipse(x,39,6.4,6.2,0,0,2*Math.PI);cb.clip();cb.drawImage(mini,0,13);cb.restore();
   eb.save();eb.beginPath();eb.ellipse(x,39,5.7,5.7,0,0,2*Math.PI);eb.clip();eb.drawImage(mini,0,0);eb.restore();
  }
  save('mini-rest-cloth.png',cloth);save('mini-eyes.png',eyes);
  for(const [name,side]of [['rim-left.png',1],['rim-right.png',-1]]){
   const c=make(941,535),b=c.getContext('2d'),im=b.createImageData(941,535);
   for(let y=0;y<535;y++)for(let x=0;x<941;x++){
    const i=(y*941+x)*4;let alpha=0;
    for(let k=1;k<=10;k++){
     const xx=x+side*k,yy=y+Math.floor(k*.3);if(xx<0||xx>=941||yy>=535)continue;
     alpha+=Math.max(0,a[(yy*941+xx)*4+3]-a[i+3])*Math.exp(-k*.43)/2;
    }
    im.data[i]=221;im.data[i+1]=195;im.data[i+2]=150;im.data[i+3]=Math.min(255,alpha*fg[i+3]/255);
   }
   b.putImageData(im,0,0);save(name,c);
  }
  return {images:out,cuts:{diskCuts,eyeCenters:[[29,39],[61,39]],sprite:[x0,y0,x1-x0+1,y1-y0+1],size:[sprite.width,sprite.height],anchor:[sprite.width/2,sprite.height/2],coordinateSpace:[941,1672],windowCrop:[0,0,941,535]}};
 },path);
 for(const [name,bytes]of Object.entries(files.images))await writeFile(resolve(root,path,name),Buffer.from(bytes,'base64'));
 await writeFile(resolve(root,path,'source/cuts.json'),JSON.stringify(files.cuts,null,2)+'\n');
 const crew='assets/art/journal-source/home/handmade/working-dock/hero/';
 const rig=JSON.parse(await readFile(resolve(root,crew,'companions.json')));
 const bones={};for(let n=0;n<=Math.round(TRANSIT_DURATION*30);n++){
  const time=n/30,pose=crewPose(transitFrame(transitStart('first')+time));
  for(const [name,p]of Object.entries(pose)){
   const setup=rig.bones.find(b=>b.name===name),a=bones[name]??={};
   if(p.rotation!==undefined)(a.rotate??=[]).push({time,value:p.rotation-(setup.rotation??0)});
   if(p.x!==undefined||p.y!==undefined)(a.translate??=[]).push({time,x:p.x??0,y:p.y??0});
   if(p.scaleX!==undefined||p.scaleY!==undefined)(a.scale??=[]).push({time,x:(p.scaleX??1)/(setup.scaleX??1),y:p.scaleY??1});
  }
 }
 rig.animations['voyage-look']={bones};await writeFile(resolve(root,path,'companions.json'),JSON.stringify(rig,null,2)+'\n');
 for(const name of ['companions.atlas','companions.png'])await copyFile(resolve(root,crew,name),resolve(root,path,name));
 const assets=[];for(const name of [...Object.keys(files.images),'companions.json','companions.atlas','companions.png','source/cuts.json','source/distant-planet.prompt.txt','source/distant-planet.png','source/port-reference.png']){
  const bytes=await readFile(resolve(root,path,name));assets.push({file:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 await writeFile(resolve(root,path,'manifest.json'),JSON.stringify({reference:'../environment/source/cuts.json',method:'built-in ImageGen isolated art; native Canvas alpha masks; fixed scene geometry',assets},null,2)+'\n');console.log(JSON.stringify(files.cuts));
}finally{await browser.close();}
