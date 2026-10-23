// Prototype-only textures; never included in the submitted 30-level package.
const materials={};
export function loadLinkedMaterials(redraw,createImage=()=>new Image()){
 for(const id of ['deck','cream','gold']){
  if(materials[id])continue;
  const image=createImage();
  image.onload=()=>{materials[id]=image;redraw();};
  image.onerror=()=>console.warn(`联动界面素材 ${id} 加载失败，使用备用绘制`);
  image.src=new URL(`./assets/linked-materials/${id}.png`,import.meta.url).href;
 }
}
export function materialsReady(){return ['deck','cream','gold'].every(id=>!!materials[id]);}
// Stretch only quiet centre strips, keeping the sculpted borders at a fixed size.
export function sliceImage(c,image,sx,sy,dx,dy,omitCentre=false){
 for(let row=0;row<sy.length-1;row++)for(let col=0;col<sx.length-1;col++){
  if(omitCentre&&row>0&&row<sy.length-2&&col>0&&col<sx.length-2)continue;
  c.drawImage(image,sx[col],sy[row],sx[col+1]-sx[col],sy[row+1]-sy[row],dx[col],dy[row],dx[col+1]-dx[col],dy[row+1]-dy[row]);
 }
}
export function deckMaterial(c,b,s){
 const image=materials.deck;if(!image)return false;
 sliceImage(c,image,[0,280,1780,2060],[20,150,600,750],
  [b.x,b.x+24/s,b.x+b.w-24/s,b.x+b.w],[b.y,b.y+17/s,b.y+b.h-17/s,b.y+b.h]);
 return true;
}
export function buttonMaterial(c,id,x,y,w,h,disabled){
 const image=materials[id];if(!image)return false;
 c.save();if(disabled)c.filter='saturate(.25) brightness(.66)';
 sliceImage(c,image,[155,460,1525,1830],[78,383,688],[x,x+h/2,x+w-h/2,x+w],[y,y+h/2,y+h]);
 c.restore();return true;
}

export function paintLinkedHull(c,image,b){
 // A fixed scale for decorated corners, star, engines and boarding ramp.
 // Only plain rails between these anchors stretch to the puzzle's dimensions.
 const k=52/320,sx=[0,320,450,806,936,1254],sy=[0,326,400,850,930,1254];
 const center=(b.x+b.w/2),middle=b.y+b.h/2;
 const dx=[b.x-320*k,b.x,center-178*k,center+178*k,b.x+b.w,b.x+b.w+318*k];
 const dy=[b.y-326*k,b.y,middle-225*k,middle+225*k,b.y+b.h,b.y+b.h+324*k];
 sliceImage(c,image,sx.map(x=>x*image.width/1254),sy.map(y=>y*image.height/1254),dx,dy,true);
 return true;
}
