const {createPreview}=require('./runtime.js');
const levelId=typeof wx!=='undefined'&&wx.getLaunchOptionsSync?.().query?.level||'J04',host=typeof wx!=='undefined'&&wx.__jigsawHost||{};
const started=createPreview(wx,wx.createCanvas(),{levelId,host});
if(typeof wx!=='undefined'){wx.__jigsawGamePromise=started;started.then(game=>{wx.__jigsawGame=game;}).catch(error=>{console.error(error);throw error;});}
