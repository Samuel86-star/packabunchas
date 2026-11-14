function createSignalLayout({width,height,safeBottom=0,capsuleCenter=32,capsuleLeft=248,capsuleBottom=capsuleCenter+16},{noteOpen=false}={}){
 const compact=width<390||height<700;
 const w=compact?Math.min(280,width-40):Math.min(366,width-24),x=(width-w)/2;
 const targetH=compact?40:70,toolsH=compact?89:123,trayH=compact?78:137;
 // Approved two-size geometry: the 320 paper never shrinks. Lower controls move
 // with the actual home indicator while their visible faces stay outside it.
 const bottom=Math.max(compact?21:40,safeBottom+(compact?2:0));
 const tools={x,y:height-bottom-toolsH,w,h:toolsH};
 const tray={x,y:tools.y-(compact?5:12)-trayH,w,h:trayH};
 let targetY=capsuleCenter+(compact?24:39);
 let paperY=targetY+targetH+(compact?5:6);
 const paperH=compact?254:Math.max(254,tray.y-10-paperY);
 if(compact)paperY=Math.min(paperY,tray.y-5-paperH);
 targetY=Math.min(targetY,paperY-(compact?5:6)-targetH);
 const target={x:(width-(compact?280:362))/2,y:targetY,w:compact?280:362,h:targetH},paper={x,y:paperY,w,h:paperH};
 const navY=capsuleCenter-22,nav={back:{x:17,y:navY,w:44,h:44},menu:{x:69,y:navY,w:44,h:44}};
 const note={x,y:compact?Math.min(49,paper.y-52):targetY,w,h:compact?52:64};
 const locatorRect={x:120,y:noteOpen?note.y-44:Math.max(4,navY-5),w:96,h:44};
 const capsuleFits=!noteOpen||capsuleBottom<=note.y,noteFits=!noteOpen||locatorRect.y+locatorRect.h<=note.y;
 const locator=navY>=0&&locatorRect.y>=0&&capsuleFits&&noteFits&&capsuleLeft-nav.menu.x-nav.menu.w-8>=locatorRect.w?locatorRect:null;
 return {compact,x,w,target,paper,tray,tools,note,locator,pageSize:compact?3:5,nav};
}

function mapTrayPage({loose,page=0,pageSize=4,nextSize=4}){
 if(!loose.length)return 0;
 const anchor=Math.min(Math.max(0,page)*pageSize,loose.length-1);
 const pages=Math.max(1,Math.ceil(loose.length/nextSize));
 return Math.max(0,Math.min(pages-1,Math.floor(anchor/nextSize)));
}

module.exports={createSignalLayout,mapTrayPage};
