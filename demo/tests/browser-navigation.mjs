import {waitForResources} from './resource-ready.mjs';
// Navigate via visible controls in isolated browser fixtures.
export async function returnHome(page){
 for(let step=0;step<8;step++){
  await waitForResources(page);
  const state=await page.evaluate(()=>JSON.parse(render_game_to_text()));
  if(state.mode==='home'&&!state.modal)return;
  const ids=state.modal?['modal-resume','modal-chapter','modal-preview-exit','modal-dismiss','modal-close']:['page-home','back','scene-back','return','journey-next','skip-travel','preview-exit','menu'];
  const button=ids.map(id=>state.buttons.find(b=>b.id===id&&!b.disabled)).find(Boolean);
  if(!button)throw Error('No visible home path from '+state.mode+' / '+state.modal);
  const point=await page.evaluate(b=>{
   if(typeof wechatViewport==='function'){const v=wechatViewport();return {x:v.offsetX+(b.x+b.w/2)*v.scale,y:v.offsetY+(b.y+b.h/2)*v.scale};}
   const box=document.querySelector('canvas').getBoundingClientRect();return {x:box.x+(b.x+b.w/2)*box.width/390,y:box.y+(b.y+b.h/2)*box.width/390};
  },button);
  await page.mouse.click(point.x,point.y);await page.evaluate(()=>advanceTime(0));await waitForResources(page);
 }
 throw Error('Home navigation did not finish');
}
