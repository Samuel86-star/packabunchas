const {createWechatGame,createWechatStorage}=require('./runtime.js');
const {createJourney}=require('./journey.js');
const {createConvoyRoute}=require('./convoy-route.js');
const {createBridgeRoute}=require('./bridge-route.js');
const {createChartRoute}=require('./chart-route.js');
const {createArrival,loadDockResources}=require('./arrival.js');
const {PACKING_CAMPAIGN:catalog}=require('./dist/packing-campaign.js');
async function startDock(options,journey=createJourney(createWechatStorage(options.wx)),legacyDock){
  const {wx}=options;
  const outdoor=legacyDock?null:require('./outdoor-assets.js');
  const startupAssets=outdoor?{...outdoor.staticAssets,...outdoor.actorAssets}:null;
  const arrivalPresentation=outdoor&&options.compassArrival?require('./arrival-outdoor.js'):null;

  function image(file,pkg='dock-assets'){
    return new Promise((resolve,reject)=>{
      const bitmap=wx.createImage();bitmap.onload=()=>resolve(bitmap);bitmap.onerror=()=>reject(Error('Cannot load '+file));bitmap.src=pkg+'/'+file;
    });
  }
  const loadPackage=name=>new Promise((success,fail)=>wx.loadSubpackage({name,success,fail}));
  const assetImage=file=>{
    const separator=file.indexOf('/');
    return image(file.slice(separator+1),file.slice(0,separator));
  };
  const packageNames=(files,extra=[])=>[...new Set([...extra,...Object.values(files).map(file=>file.split('/')[0])])];
  const loadAssetPackages=files=>Promise.all(packageNames(files).map(loadPackage));
  const arrival=options.compassArrival?createArrival(options,image,()=>{
    const current=catalog.loadSave(journey.storage,catalog);
    return current.blocked||current.save.reducedMotion;
  },arrivalPresentation):null;
  let materials;
  try{
    materials=await loadDockResources({screen:arrival,
      ...(outdoor?{files:startupAssets,image:assetImage,
        packages:packageNames(startupAssets,['journey-assets','dock-assets']).map(name=>[name,()=>loadPackage(name)]),
        loadFont:()=>{
          const font=wx.loadFont('journey-assets/assets/fonts/star-journal.ttf');
          const statusFont=wx.loadFont('dock-assets/dock-display.ttf');
          return font&&statusFont?{font,statusFont}:null;
        }}:{image,loadPackage:()=>loadPackage('dock-assets'),loadFont:()=>wx.loadFont('dock-assets/dock-display.ttf')})});
  }finally{arrival?.detach();}
  const convoy=createConvoyRoute(journey,async()=>{
    await new Promise((ok,fail)=>wx.loadSubpackage({name:'convoy-assets',success:ok,fail}));
    return Object.fromEntries(await Promise.all(['sky','paper','frame','felt','boat-1','boat-2','exit-portal','crate'].map(async name=>[name,await image(name+(name==='sky'?'.jpg':'.png'),'convoy-assets')])));
  });
  const dockRoutes={convoy,bridge:createBridgeRoute(journey,{wx,image}),chart:createChartRoute(journey,{wx,image})};
  function reportFault(detail){console.warn('环形工作船坞',detail);}
  const shared={journey,dockRoutes,reportFault};
  let homeView,scene,outdoorTextures;
  if(outdoor){
    const {base,settings,recommend,continue:continued,font,
      'sky-extension':sky,'ground-extension':ground,...plaqueTextures}=materials;
    outdoorTextures={base};
    for(const id of Object.keys(outdoor.actorAssets)){
      outdoorTextures[id]=plaqueTextures[id];
      delete plaqueTextures[id];
    }
    const {createLobbyPainter}=require('./outdoor-painter.js');
    const makeCanvas=(width,height)=>{
      const surface=wx.createOffscreenCanvas?wx.createOffscreenCanvas({type:'2d',width,height}):wx.createCanvas();
      surface.width=width;surface.height=height;return surface;
    };
    try{
      scene=createLobbyPainter({
        assets:outdoorTextures,rigs:outdoor.rigs,spine:require('./motion-spine.js'),makeCanvas,
        rasterWidth:720,rasterHeight:1280,
      });
    }catch(error){
      reportFault('站点待机姿态初始化失败 · '+String(error?.message??error));
    }
    const {createOutdoorHomeView}=require('./outdoor-view.js');
    homeView=createOutdoorHomeView({rest:base,plaqueTextures,extensions:{sky,ground},
      paintInitial:scene&&((context)=>scene.paintRest(context,false)),
      decorations:{settings,recommend,continue:continued},...font,...shared});
  }else{
    homeView=legacyDock.createDockView({...materials,...shared});
  }
  homeView.arrival=arrival;
  const game=createWechatGame({...options,homeView,storage:journey.storage});
  // A pending result may resume directly into a different screen.
  if(arrival&&game.getState().mode!=='home')homeView.arrival=null;
  function onError(message){
    if(homeView.step&&game.getState().mode==='home'){
      reportFault(homeView.step+' @ '+homeView.frameSeconds.toFixed(2)+'s · '+String(message));
    }
  }
  wx.onError?.(onError);
  // Cold loading of optional effects never holds the five active signs hostage.
  let disposed=false;
  async function loadMotion(){
    if(!outdoor){
      await loadAssetPackages(legacyDock.motionAssets);
      return legacyDock.createMotionScene({wx,image:assetImage});
    }
    if(!scene)return null;
    const {'sky-extension-opening':upperOpening,...coreMotion}=outdoor.motionAssets;
    await loadAssetPackages(coreMotion);
    if(disposed)return null;
    const moving=await Promise.all(Object.entries(coreMotion).map(async([id,file])=>[id,await assetImage(file)]));
    if(disposed)return null;
    Object.assign(outdoorTextures,Object.fromEntries(moving));
    scene.prepareAtmosphere();
    if(!upperOpening)return scene;
    let openingRequest;
    return {...scene,paintUpperSky(context,seconds){
      openingRequest??=assetImage(upperOpening).then(mask=>{
        if(disposed)return;
        outdoorTextures['sky-extension-opening']=mask;game.redraw();
      }).catch(error=>reportFault('长屏天空遮罩载入失败 · '+String(error?.message??error)));
      scene.paintUpperSky(context,seconds);
    }};
  }
  loadMotion()
    .then(scene=>{
      if(disposed){return;}
      homeView.motion=scene;game.redraw();
    }).catch(error=>{
      if(disposed)return;
      homeView.motionError=String(error?.message??error);
      console.warn('船坞动效加载失败，保留静态入口',error);game.redraw();
    });
  return {...game,destroy(){disposed=true;wx.offError?.(onError);game.destroy();}};
}
module.exports={startDock};
