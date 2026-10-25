// Generated from demo/journey-art.js by build.mjs. Do not edit.
const {loadGameArt}=require('./art-assets.js');

const JOURNEY_ART_ASSETS=Object.freeze([
  {id:'companion-journal',file:'companion-journal.png'},
  {id:'postcard-turntable',file:'postcard-turntable.png'},
  {id:'postcard-twin',file:'postcard-twin.png'},
  {id:'postcard-dawn',file:'postcard-dawn.png'},
  {id:'planet-mint',file:'planet-mint.png'},
  {id:'planet-echo',file:'planet-echo.png'},
  {id:'planet-ring',file:'planet-ring.png'},
  {id:'planet-turntable',file:'planet-turntable.png'},
  {id:'planet-twin',file:'planet-twin.png'},
  {id:'planet-dawn',file:'planet-dawn.png'},
]);

function loadJourneyArt(options){
  return loadGameArt({...options,assets:JOURNEY_ART_ASSETS});
}

module.exports={JOURNEY_ART_ASSETS,loadJourneyArt};
