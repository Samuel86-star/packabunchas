const {startDock}=require('./dock-boot.js');
// Clear debug mode left by previous previews before measuring device cost.
try{wx.setEnableDebug?.({enableDebug:false,fail:()=>{}});}catch{/* Unsupported hosts can still play. */}
const options={wx,canvas:wx.createCanvas(),requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,audioDiagnostics:false,compassArrival:true};
function launch(){
  return startDock(options).catch(error=>{
    console.warn('船坞载入失败',error);
    wx.showModal({title:'船坞暂未载入',content:'请检查网络后重试。',showCancel:false,confirmText:'重试',success:result=>{if(result.confirm)launch();}});
  });
}
launch();
