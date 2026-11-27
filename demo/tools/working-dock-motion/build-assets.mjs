import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const root = process.cwd();
const path = 'assets/art/journal-source/home/handmade/working-dock/life/';
const cuts = JSON.parse(await readFile(resolve(root,path,'source/cuts.json')));
const {chromium} = await import(process.env.DOCK_PLAYWRIGHT_MODULE ?? 'playwright');
const browser = await chromium.launch({headless:true,executablePath:process.env.DOCK_CHROME_PATH});
try {
  const page = await browser.newPage();
  await page.goto('http://127.0.0.1:8774/'+cuts.master);
  const output = await page.evaluate(async ({path,cuts})=>{
    const surface=(w=941,h=1672)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
    async function load(name){const i=new Image();i.src='/'+name+'?revision=life-assets';await i.decode();return i;}
    const [master,clean,blank,cart,assembly,blink,tagless]=await Promise.all([cuts.master,path+'source/scene-clean.png',path+'source/empty-boards.png',path+'source/cart-poses.png','assets/art/journal-source/home/handmade/working-dock/assembly/berth-clean.png',path+'source/crew-blink.png',path+'source/tag-clean.png'].map(load));
    const result={},placements={},sprites={};
    const save=(name,c)=>{
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let x0=c.width,y0=c.height,x1=0,y1=0;
      for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++)if(pixels[(y*c.width+x)*4+3]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
      if(x0>x1)throw new Error('Empty cut '+name);
      const trimmed=surface(x1-x0+1,y1-y0+1);trimmed.getContext('2d').drawImage(c,-x0,-y0);
      placements[name]=[x0,y0,trimmed.width,trimmed.height];result[name]=trimmed.toDataURL().split(',')[1];sprites[name]=trimmed;
    };
    function clipped(source,paths){const c=surface(),b=c.getContext('2d');b.drawImage(source,0,0,941,1672);b.globalCompositeOperation='destination-in';b.fillStyle='white';const mask=surface(),m=mask.getContext('2d');paths.forEach(p=>m.fill(new Path2D(p)));b.drawImage(mask,0,0);b.globalCompositeOperation='source-over';return c;}
    const cleanPaths=[...Object.values(cuts.plates).map(p=>p.path),cuts.tag];
    // A narrow underpaint margin is exposed by the 2% press. Do not replace the
    // scene beyond this footprint with generated architecture.
    const patch=surface(),p=patch.getContext('2d');p.drawImage(clean,0,0,941,1672);
    const mask=surface(),m=mask.getContext('2d');m.lineJoin='round';m.lineWidth=14;
    cleanPaths.forEach(s=>{const shape=new Path2D(s);m.fill(shape);m.stroke(shape);});
    p.globalCompositeOperation='destination-in';p.drawImage(mask,0,0);save('scene-patches.png',patch);
    const crewPatch=surface(),cp=crewPatch.getContext('2d');cp.drawImage(clean,0,0,941,1672);
    const crewMask=surface(),cm=crewMask.getContext('2d');cm.lineWidth=12;
    Object.values(cuts.crew).forEach(c=>{cm.fill(new Path2D(c.path));cm.stroke(new Path2D(c.path));});
    cp.globalCompositeOperation='destination-in';cp.drawImage(crewMask,0,0);save('crew-underpaint.png',crewPatch);
    const plate=surface(650,518),b=plate.getContext('2d');b.drawImage(assembly,0,0);b.drawImage(crewPatch,0,535,650,518,0,0,650,518);save('berth-clean.png',plate);
    const foreground=surface(650,518);foreground.getContext('2d').drawImage(clipped(master,[cuts.easel]),0,535,650,518,0,0,650,518);save('berth-foreground.png',foreground);
    for(const [id,c]of Object.entries(cuts.crew)){
      const body=clipped(master,[c.path]);save(`${id}.png`,body);
      const closed=surface(),b=closed.getContext('2d');b.save();b.beginPath();c.eyes.forEach(([x,y,rx,ry])=>{b.moveTo(x+rx,y);b.ellipse(x,y,rx,ry,0,0,Math.PI*2);});b.clip();b.drawImage(blink,300,930,250,150);b.restore();save(`${id}-eyes.png`,closed);
    }
    const crewAtlas=surface(256,128),crewBrush=crewAtlas.getContext('2d');
    for(const [name,x,y]of [['mint',2,2],['peach',90,2],['mint-eyes',2,90],['peach-eyes',55,90]])crewBrush.drawImage(sprites[name+'.png'],x,y);
    result['companions.png']=crewAtlas.toDataURL().split(',')[1];placements['companions.png']=[0,0,256,128];
    for(const [id,c]of Object.entries(cuts.plates)){
      const frame=clipped(id==='packing'?tagless:master,[c.path]),f=frame.getContext('2d');
      f.save();f.clip(new Path2D(c.path));const [x,y,w,h]=c.inside;f.drawImage(id==='packing'?tagless:blank,x,y,w,h,x,y,w,h);f.restore();save(`plates/${id}-frame.png`,frame);
      for(const [part,box]of [['preview',c.preview],['icon',c.icon]]){
        const layer=surface(),l=layer.getContext('2d');l.drawImage(master,...box,...box);save(`plates/${id}-${part}.png`,layer);
      }
      // An annular mask includes only the stitched metal rim, never lettering.
      const rim=surface(),r=rim.getContext('2d');r.strokeStyle='white';r.lineWidth=8;r.stroke(new Path2D(c.path));save(`plates/${id}-rim.png`,rim);
    }
    save('recommend-blank.png',clipped(blank,[cuts.tag]));
    save('track-foreground.png',clipped(master,cuts.trackOccluders));
    // Each sprite retains native alpha. Connected alpha bounds are measured
    // inside its third, so generator padding never becomes the wheel anchor.
    const sheet=surface(cart.width,cart.height),s=sheet.getContext('2d',{willReadFrequently:true});s.drawImage(cart,0,0);
    const pixels=s.getImageData(0,0,sheet.width,sheet.height).data;
    for(let pose=0;pose<3;pose++){
      const from=Math.floor(sheet.width*pose/3),to=Math.floor(sheet.width*(pose+1)/3);
      let x0=to,y0=sheet.height,x1=from,y1=0;
      for(let y=0;y<sheet.height;y++)for(let x=from;x<to;x++)if(pixels[(y*sheet.width+x)*4+3]>100){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
      const c=surface(x1-x0+5,y1-y0+5);c.getContext('2d').drawImage(cart,x0-2,y0-2,c.width,c.height,0,0,c.width,c.height);save(`cart-${pose}.png`,c);
      if(pose===1)for(const [index,[x,y,rx,ry]]of cuts.cartWheels.entries()){
        const wheel=surface(c.width,c.height),w=wheel.getContext('2d');w.save();w.beginPath();w.ellipse(x,y,rx,ry,0,0,Math.PI*2);w.clip();w.drawImage(c,0,0);w.restore();save(`wheel-${index}.png`,wheel);
      }
    }
    const reference=surface(),ref=reference.getContext('2d');ref.drawImage(master,0,0);ref.drawImage(crewPatch,0,0);Object.values(cuts.crew).forEach(c=>ref.drawImage(clipped(master,[c.path]),0,0));save('crew-reassembled.png',reference);
    const sheetPreview=surface(941,1000),sp=sheetPreview.getContext('2d');sp.fillStyle='#202936';sp.fillRect(0,0,941,1000);sp.drawImage(clean,0,0,470,835);sp.drawImage(master,471,0,470,835);sp.drawImage(cart,0,835,941,165);save('layer-preview.png',sheetPreview);
    result['placements.json']=btoa(JSON.stringify(placements));return result;
  },{path,cuts});
  for(const [name,base64]of Object.entries(output)){await mkdir(resolve(root,path,name,'..'),{recursive:true});await writeFile(resolve(root,path,name),Buffer.from(base64,'base64'));}
  const placements=JSON.parse(Buffer.from(output['placements.json'],'base64'));
  const locations={'mint':[2,2],'peach':[90,2],'mint-eyes':[2,90],'peach-eyes':[55,90]};
  let atlas='companions.png\nsize: 256,128\nfilter: Linear,Linear\npma: false\n';
  const rig={skeleton:{spine:'4.2.00',images:'./'},bones:[{name:'root'}],slots:[],skins:[{name:'default',attachments:{}}],animations:{respond:{bones:{}},blink:{slots:{}}}};
  for(const id of ['mint','peach']){
    const [px,py]=cuts.crew[id].pivot;rig.bones.push({name:id,parent:'root',x:px,y:-py});
    for(const suffix of ['','-eyes']){
      const name=id+suffix,[x,y,w,h]=placements[name+'.png'],[ax,ay]=locations[name];
      atlas+=`${name}\n  bounds: ${ax},${ay},${w},${h}\n`;
      rig.slots.push({name,bone:id,...(!suffix?{attachment:name}:{})});
      rig.skins[0].attachments[name]={[name]:{type:'region',path:name,x:x+w/2-px,y:py-y-h/2,width:w,height:h}};
    }
    const delay=id==='peach'?.22:0,strength=id==='peach'?.5:1;
    const keys=[[0,0],[.28,1],[.55,1],[.85,-.12],[1.08,0]];
    rig.animations.respond.bones[id]={rotate:keys.map(([time,value])=>({time:time+delay,value:value*4.87*strength})),scale:keys.map(([time,value])=>({time:time+delay,x:1+.018*value*strength,y:1-.025*value*strength}))};
    rig.animations.blink.slots[id+'-eyes']={attachment:[{time:0,name:id+'-eyes'},{time:.13,name:null}]};
  }
  await writeFile(resolve(root,path,'companions.atlas'),atlas);
  await writeFile(resolve(root,path,'companions.json'),JSON.stringify(rig,null,2)+'\n');
  const records=[];for(const name of ['companions.json','companions.atlas','dock-display.ttf','OFL.txt','source/font.json','source/prompts.json','source/scene-clean.png','source/empty-boards.png','source/cart-poses.png','source/crew-blink.png','source/tag-clean.png','source/cuts.json',...Object.keys(output)]){const bytes=await readFile(resolve(root,path,name));records.push({file:name,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}
  const masterSha256=createHash('sha256').update(await readFile(resolve(root,cuts.master))).digest('hex');
  await writeFile(resolve(root,path,'manifest.json'),JSON.stringify({master:cuts.master,masterSha256,tool:'built-in imagegen + native Canvas alpha cuts',assets:records},null,2)+'\n');
  console.log(`Exported ${Object.keys(output).length} layers and manifest`);
}finally{await browser.close();}
