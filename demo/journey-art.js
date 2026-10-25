import {loadGameArt} from './art-assets.js';

export const JOURNEY_ART_ASSETS=Object.freeze([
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

export function loadJourneyArt(options){
  return loadGameArt({...options,assets:JOURNEY_ART_ASSETS});
}
