// Generated from demo/journal-navigation.js by build.mjs. Do not edit.
// Physical navigation geometry shared by paint, touch targets and puzzle layout.
// A browser has no system capsule; native hosts provide its reserved boundary.
function journalNavigationLayout(v,count=2){
 const s=v.scale,u=1/s,n=v.navigation,ox=v.offsetX??0,oy=v.offsetY??0;
 const left=(v.insetLeft??0)+12,d=44,gap=12;
 let top=n?Math.max(n.top??0,Math.min(n.center-d/2,(v.insetTop??oy)-d)):8;
 const right=n?.right??Infinity;
 // Move the whole game-navigation group below an unusually wide capsule.
 if(n&&left+d*count+gap*(count-1)+12>right)top=Math.max(v.insetTop??oy,top+d)+4;
 return {x:(left-ox)*u,y:(top-oy)*u,d:d*u,gap:gap*u,visualSize:38*u,contentTop:Math.max(0,(top+d-oy)*u)};
}
function journalNavigationSecondary(ui){
 if(ui.mode==='play')return {id:'rules',label:'玩法说明',action:'rules',navIcon:'book'};
 if(ui.mode==='launch')return {id:'back',label:ui.previewing?'退出试玩':'返回航线',action:ui.previewing?'preview-exit':'chapter',navIcon:'back'};
 if(['friends','album','chapter','preview-route','result'].includes(ui.mode)||ui.mode==='postcard'&&!ui.postcardCelebration)return {id:'page-home',label:'返回首页',action:'home',navIcon:'home'};
 return null;
}

module.exports={journalNavigationLayout,journalNavigationSecondary};
