// Generated from demo/journal-art.js by build.mjs. Do not edit.
const {loadGameArt}=require('./art-assets.js');

// Blank material layers only; live labels, numbers, icons and puzzle states are painted separately.
// keepRegions removes unused atlas artwork without changing crop coordinates.
// Source dimensions are retained so approved mockup crop coordinates survive packaging.
const JOURNAL_ART_ASSETS=Object.freeze([
  {id:'journal-home-ui',file:'home-ui.png',source:'assets/art/journal-source/home/handmade/ui-components.png',sourceWidth:941,sourceHeight:1672,keepRegions:[[130, 35, 680, 270], [66, 286, 814, 650], [60, 950, 825, 265], [26, 1225, 890, 390]],maxEdge:960},
  {id:'journal-play-single',file:'play-single.png',source:'assets/art/journal-source/play/handmade/single-ui.png',sourceWidth:941,sourceHeight:1672,keepRegions:[[300, 65, 340, 90], [160, 435, 620, 370], [325, 872, 294, 56], [0, 988, 941, 417], [25, 1456, 293, 146]],maxEdge:1024},
  {id:'journal-cabin-tall',file:'cabin-tall.png',source:'assets/art/journal-source/play/handmade/cabin-tall.png',sourceWidth:1169,sourceHeight:1345,maxEdge:640},
  {id:'journal-cabin-complete',file:'cabin-complete.png',source:'assets/art/journal-source/play/handmade/cabin-complete.png',sourceWidth:1536,sourceHeight:1024,maxEdge:768},
  {id:'journal-play-sky',file:'play-sky.jpg',source:'assets/art/journal-source/play/handmade/watercolor-sky.png',sourceWidth:941,sourceHeight:1672,maxEdge:1280,jpegQuality:72,jpegOptimized:true},
  {id:'journal-friends-ui',file:'friends-ui.png',source:'assets/art/journal-source/friends/handmade/journal-components.png',sourceWidth:941,sourceHeight:1672,maxEdge:1672},
  {id:'journal-crumpled-paper',file:'crumpled-paper.jpg',source:'assets/art/journal-source/friends/handmade/crumpled-paper.png',sourceWidth:1024,sourceHeight:1536,maxEdge:1024,jpegQuality:75,jpegOptimized:true},
  {id:'journal-buddy-04',file:'buddy-04.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-04.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-buddy-08',file:'buddy-08.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-08.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-buddy-12',file:'buddy-12.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-12.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-buddy-16',file:'buddy-16.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-16.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-buddy-19',file:'buddy-19.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-19.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-buddy-25',file:'buddy-25.jpg',source:'assets/art/journal-source/friends/handmade/portraits/buddy-25.png',sourceWidth:1774,sourceHeight:887,maxEdge:1280,jpegQuality:84},
  {id:'journal-route-ui',file:'route-ui.png',source:'assets/art/journal-source/route/handmade/components.png',sourceWidth:941,sourceHeight:1671,keepRegions:[[275, 26, 405, 260], [32, 1416, 879, 226]],maxEdge:768},
  {id:'journal-route-islands',file:'route-islands.png',source:'assets/art/journal-source/route/handmade/islands.png',sourceWidth:1536,sourceHeight:1024,maxEdge:768,pngColors:128},
  {id:'journal-route-ring',file:'route-ring.png',source:'assets/art/journal-source/route/handmade/ring-planet.png',sourceWidth:1448,sourceHeight:1086,maxEdge:160},
  {id:'journal-album-paper',file:'album-paper.jpg',source:'assets/art/journal-source/album/handmade/journal-paper.png',sourceWidth:941,sourceHeight:1672,maxEdge:1536,jpegQuality:68,jpegOptimized:true},
  {id:'journal-settings-ui',file:'settings-ui.png',source:'assets/art/journal-source/settings/handmade/controls.png',sourceWidth:941,sourceHeight:1672,keepRegions:[[620, 422, 315, 155], [620, 627, 315, 155], [8, 1016, 927, 190], [8, 1403, 927, 207]],maxEdge:768},
  {id:'journal-settings-panel',file:'settings-panel.png',source:'assets/art/journal-source/settings/handmade/panel.png',sourceWidth:941,sourceHeight:1671,keepRegions:[[28, 199, 884, 1368]],maxEdge:1024},
  {id:'journal-postcard-1',file:'postcard-1.jpg',source:'assets/art/journal-source/album/handmade/mint-postcard.png',sourceWidth:1122,sourceHeight:1402,maxEdge:1024,jpegQuality:68,jpegOptimized:true},
  {id:'journal-postcard-2',file:'postcard-2.jpg',source:'assets/art/journal-source/album/handmade/planet-watercolors.png',sourceWidth:1536,sourceHeight:1024,crop:[512, 0, 512, 512],maxEdge:512,jpegQuality:68,jpegOptimized:true},
  {id:'journal-postcard-3',file:'postcard-3.jpg',source:'assets/art/journal-source/album/handmade/planet-watercolors.png',sourceWidth:1536,sourceHeight:1024,crop:[1024, 0, 512, 512],maxEdge:512,jpegQuality:68,jpegOptimized:true},
  {id:'journal-postcard-4',file:'postcard-4.jpg',source:'assets/art/journal-source/album/handmade/planet-watercolors.png',sourceWidth:1536,sourceHeight:1024,crop:[0, 512, 512, 512],maxEdge:512,jpegQuality:68,jpegOptimized:true},
  {id:'journal-postcard-5',file:'postcard-5.jpg',source:'assets/art/journal-source/album/handmade/planet-watercolors.png',sourceWidth:1536,sourceHeight:1024,crop:[512, 512, 512, 512],maxEdge:512,jpegQuality:68,jpegOptimized:true},
  {id:'journal-postcard-6',file:'postcard-6.jpg',source:'assets/art/journal-source/album/handmade/planet-watercolors.png',sourceWidth:1536,sourceHeight:1024,crop:[1024, 512, 512, 512],maxEdge:512,jpegQuality:68,jpegOptimized:true},
  {id:'journal-washes',file:'washes.png',source:'assets/art/journal-source/play/handmade/approved-dual.png',sourceWidth:941,sourceHeight:1672,samples:[[252,586,65,64],[624,475,65,65],[534,1260,65,65],[170,1018,65,65],[577,1103,65,65],[163,1252,65,65]],maxEdge:390},
]);

function loadJournalArt(options){
  return loadGameArt({...options,assets:JOURNAL_ART_ASSETS});
}

// A stable square window for fragments/rewards, independent of export resolution.
// The complete mint card uses the full portrait; its four fragments use this inset.
function journalPostcardCrop(chapterId,quadrant=null){
  const size=chapterId===1?[1122,1402]:[512,512];
  const source=chapterId===1?[0,140,1122,1122]:[0,0,512,512];
  if(quadrant!==null){const half=source[2]/2;source[0]+=quadrant%2*half;source[1]+=Math.floor(quadrant/2)*half;source[2]=source[3]=half;}
  return {source,size};
}

module.exports={JOURNAL_ART_ASSETS,loadJournalArt,journalPostcardCrop};
