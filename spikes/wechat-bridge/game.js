const {createPreview}=require('./runtime.js');
const canvas=wx.createCanvas();
createPreview(wx,canvas).catch(error=>{
 console.error(error);
 const c=canvas.getContext('2d');c.fillStyle='#f4e2bd';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#593c27';c.font='16px serif';c.textAlign='center';c.fillText('施工台未能打开，请重新进入。',canvas.width/2,canvas.height/2);
});
