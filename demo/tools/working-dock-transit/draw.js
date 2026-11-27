import {createDockView as createPort} from '../working-dock-hero/draw.js';
import {createFlight} from './flight.js';
import {createCompanions} from '../working-dock-hero/companions.js';
export {dockFrame,entryRect,IDLE_START} from './motion.js';
const source=new URL('../../../assets/art/journal-source/home/handmade/working-dock/transit/',import.meta.url);
export const freightBody={length:62.4,widthOverGauge:6,rimZ:34,parcelLength:36.4,parcelWidthRatio:.91,parcelHeight:24.7};
export async function createDockView(canvas){
 const flight=await createFlight();
 return createPort(canvas,{flight,cartBody:freightBody,createCrew:(context,loadImage)=>createCompanions(context,loadImage,source)});
}
