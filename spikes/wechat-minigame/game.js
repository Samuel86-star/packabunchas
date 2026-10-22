const {createWechatGame}=require('./runtime.js');
createWechatGame({wx,canvas:wx.createCanvas(),requestFrame:requestAnimationFrame,cancelFrame:cancelAnimationFrame});
