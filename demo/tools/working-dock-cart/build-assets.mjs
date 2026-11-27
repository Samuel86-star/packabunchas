import {readFile,writeFile,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const path='assets/art/journal-source/home/handmade/working-dock/cart/';
const config=JSON.parse(await readFile(path+'source/model.json'));
await copyFile(config.master,path+'scene.png');
const {chromium}=await import(process.env.DOCK_PLAYWRIGHT_MODULE??'playwright');
const browser=await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try{
  const page=await browser.newPage();await page.goto('http://127.0.0.1:8774/'+config.master);
  const output=await page.evaluate(async({path,config})=>{
    const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
    const load=async file=>{const i=new Image();i.src='/'+file+'?revision=cart-rig';await i.decode();return i;};
    const [atlas,scene,wheel]=await Promise.all([load(path+'source/material-atlas.png'),load(config.master),load(path+'wheel-face.png')]);
    const out={},textures={wheel};
    const save=(name,c)=>out[name]=c.toDataURL().split(',')[1];
    for(const [index,name]of ['wood','canvas','brass','iron'].entries()){
      const sy=Math.floor(index/2)*atlas.height/2+(index===0?atlas.height*.16:0),sh=atlas.height/2*(index===0?.36:1);
      const c=make(256,256);c.getContext('2d').drawImage(atlas,(index%2)*atlas.width/2,sy,atlas.width/2,sh,0,0,256,256);textures[name]=c;save(name+'.png',c);
    }
    const foreground=make(...config.size),f=foreground.getContext('2d');f.drawImage(scene,0,0,...config.size);f.globalCompositeOperation='destination-in';
    const mask=make(...config.size),m=mask.getContext('2d');for(const p of config.occluders)m.fill(new Path2D(p));f.drawImage(mask,0,0);save('foreground.png',foreground);
    const clean=make(341,640);clean.getContext('2d').drawImage(scene,600,790,341,640,0,0,341,640);save('track-clean.png',clean);
    const {createTrack,cartPose}=await import('/demo/tools/working-dock-cart/rig.js');
    const {createCartRenderer}=await import('/demo/tools/working-dock-cart/render.js');
    const draw=createCartRenderer(config,textures);
    const turns=make(1280,640),t=turns.getContext('2d');t.fillStyle='#29313b';t.fillRect(0,0,1280,640);
    for(let i=0;i<8;i++){
      const a=i/8*Math.PI*2;
      const straight={...config,track:[[0,0],[1000*Math.cos(a),1000*Math.sin(a)*config.projection.groundTilt]]};
      const pose=cartPose(createTrack(straight),straight,.5),shift=[0-pose.center[0],0-pose.center[1]];
      const move=p=>{p[0]+=shift[0];p[1]+=shift[1];};move(pose.center);pose.axles.forEach(p=>move(p.center));pose.wheels.forEach(w=>{move(w.center);move(w.contact);});
      t.save();t.translate((i%4)*320+160,Math.floor(i/4)*320+215);t.scale(3,3);draw(t,pose);t.restore();
      t.fillStyle='#e7d2b1';t.font='18px sans-serif';t.textAlign='center';t.fillText(i*45+'°',(i%4)*320+160,Math.floor(i/4)*320+285);
    }
    save('turnaround.png',turns);
    const assembled=make(...config.size),a=assembled.getContext('2d');a.drawImage(scene,0,0,...config.size);draw(a,cartPose(createTrack(config),config,.16));a.drawImage(foreground,0,0);save('reassembled.png',assembled);
    const diagnostic=make(...config.size),d=diagnostic.getContext('2d');d.drawImage(scene,0,0,...config.size);const track=createTrack(config);
    for(const side of [-1,1]){d.strokeStyle=side<0?'#3de7ee':'#ffe383';d.lineWidth=1.3;d.beginPath();for(let i=0;i<=300;i++){const r=track.rail(i/300*track.total,side);const p=[r[0],r[1]*config.projection.groundTilt];if(i)d.lineTo(...p);else d.moveTo(...p);}d.stroke();}
    for(const progress of [.1,.3,.5,.7,.9])draw(d,cartPose(track,config,progress),{debug:true});save('contact-check.png',diagnostic);
    return out;
  },{path,config});
  for(const [name,data]of Object.entries(output))await writeFile(path+name,Buffer.from(data,'base64'));
  const sources=[config.master,'assets/art/journal-source/home/handmade/working-dock/life/wheel-0.png'];
  const record=async(file,base='')=>{const b=await readFile(base+file);return {file,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};};
  const assets=await Promise.all(['source/model.json','source/prompts.json','source/material-atlas.png','scene.png','wheel-face.png',...Object.keys(output)].map(f=>record(f,path)));
  await writeFile(path+'manifest.json',JSON.stringify({scope:'continuous steering cart asset; independent and combined browser previews only, not the formal lobby',sources:await Promise.all(sources.map(s=>record(s))),assets},null,2)+'\n');
  console.log(`Exported ${Object.keys(output).length} textures, foregrounds and pose checks`);
}finally{await browser.close();}
