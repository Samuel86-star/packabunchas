// Await the current page's decoded resources, including hosts with a frozen RAF.
// Zero-time flushing paints pending delivery without skipping any transition.
export async function waitForResources(page,{flush=true}={}){
 await page.waitForFunction(flush=>{
  if(!window.render_game_to_text)return false;
  if(flush)window.advanceTime?.(0);
  return JSON.parse(render_game_to_text()).resources.phase==='ready';
 },flush,{polling:50});
}
