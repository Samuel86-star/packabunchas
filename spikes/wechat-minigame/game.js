const {createWechatGame}=require('./runtime.js');
// Clear debug mode left by previous previews before measuring device cost.
try{wx.setEnableDebug?.({enableDebug:false,fail:()=>{}});}catch{/* Unsupported hosts can still play. */}
createWechatGame({wx,canvas:wx.createCanvas(),requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame,audioDiagnostics:false});
