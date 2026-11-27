// Device-review entry, installed as game.js in the temporary preview only.
const {startDock}=require('./dock-legacy.js');
const {createJourney}=require('./journey.js');
const {createWechatStorage}=require('./runtime.js');
const build='__ARRIVAL_BUILD__';
const canvas=wx.createCanvas();
const prefix='qa.loading.compass.'+build+'.';
const storage=createWechatStorage({
  getStorageSync:key=>wx.getStorageSync(prefix+key),
  setStorageSync:(key,value)=>wx.setStorageSync(prefix+key,value),
});
try{wx.setEnableDebug?.({enableDebug:false,fail:()=>{}});}catch{/* Optional host setting. */}

const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function reviewImages(read,failOnce){
  let sawPorthole;
  const watchNeedle=new Promise(resolve=>{sawPorthole=resolve;}).then(()=>wait(2200));
  let firstAtlas=true;
  return function image(file,pkg='dock-assets'){
    if(pkg==='arrival-assets'&&file==='porthole.jpg'){
      const result=read(file,pkg);
      result.then(sawPorthole,sawPorthole);
      return result;
    }
    if(pkg==='dock-assets'&&file==='parts.png'){
      const first=firstAtlas;
      firstAtlas=false;
      const path=first&&failOnce?'missing-entrances-for-device-review.png':file;
      return (first?watchNeedle:wait(1000)).then(()=>read(path,pkg));
    }
    // Expose the handoff from the rest image to optional motion on warm caches.
    if(pkg==='dock-assets'&&file==='stage.jpg')return wait(1000).then(()=>read(file,pkg));
    return read(file,pkg);
  };
}

let game=null,choosing=false,starting=false,offerOnReturn=false;
async function launch(failOnce){
  starting=true;
  try{
    game?.destroy();game=null;
    game=await startDock({wx,canvas,requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,
      compassArrival:true,reviewImages:read=>reviewImages(read,failOnce)},createJourney(storage));
  }catch(error){
    console.warn('泊位灯真机预览',error);
    wx.showModal({title:'预览未能启动',content:'点确定回到复测选择。',showCancel:false,success:choose});
  }finally{starting=false;}
}
function choose(){
  if(choosing||starting)return;
  choosing=true;
  wx.showModal({
    title:'泊位灯复测 '+build,content:'看字标上方的铜针和桥底泊位灯。进入大厅后，点顶部正中的星空可再测一次。',
    confirmText:'正常加载',cancelText:'失败重试',
    success(result){choosing=false;if(result.confirm||result.cancel)launch(!result.confirm);},
    fail(){choosing=false;if(!game)launch(false);},
  });
}
function lobbyScene(){
  if(!game||choosing||starting)return null;
  const state=game.getState();
  if(state.mode!=='home'||state.modal||!state.buttons.some(button=>button.id==='dock-convoy'))return null;
  return state.homeLobby?.scene;
}
wx.onTouchEnd(event=>{
  if(event.touches?.length||event.changedTouches?.length!==1)return;
  const scene=lobbyScene();if(!scene)return;
  const touch=event.changedTouches[0];
  const x=(touch.clientX-scene.left)/scene.scale,y=(touch.clientY-scene.top)/scene.scale;
  if(x>=345&&x<=585&&y>=52&&y<=198)choose();
});
wx.onHide(()=>{offerOnReturn=!!lobbyScene();});
wx.onShow(()=>{if(offerOnReturn){offerOnReturn=false;choose();}});
choose();
