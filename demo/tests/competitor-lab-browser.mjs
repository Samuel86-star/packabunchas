// Run with Playwright's page argument (the browser MCP accepts this function).
export default async function checkCompetitorLab(page){
 const p=await page.context().newPage(),errors=[],results=[];
 const root='/Users/maerun/Projects/maerun-games/packabunchas',base='http://127.0.0.1:8777';
 const check=(ok,message)=>{if(!ok)throw new Error(message);};
 const state=async()=>JSON.parse(await p.evaluate(()=>window.render_game_to_text()));
 const open=async(id,width=390)=>{await p.setViewportSize({width,height:844});await p.goto(`${base}/demo/competitor-lab/?id=${id}`);await p.waitForFunction(()=>window.render_game_to_text);await p.evaluate(()=>document.fonts.ready);};
 const click=async(id)=>p.locator('#'+id).click();
 const drag=async(id,x,y)=>{
  await p.locator('canvas').scrollIntoViewIfNeeded();const s=await state(),v=s.views.find(v=>v.id===id),box=await p.locator('canvas').boundingBox();
  const scale=box.width/360,from={x:box.x+(v.x+(v.cells[0][0]+.5)*v.u)*scale,y:box.y+(v.y+(v.cells[0][1]+.5)*v.u)*scale};
  const to={x:box.x+(s.board.x+(x+v.cells[0][0]+.5)*s.board.u)*scale,y:box.y+(s.board.y+(y+v.cells[0][1]+.5)*s.board.u)*scale};
  await p.mouse.move(from.x,from.y);await p.mouse.down();await p.mouse.move(to.x,to.y,{steps:8});await p.mouse.up();
 };
 p.on('pageerror',e=>errors.push(e.message));
 try{
  for(const id of ['UB','UK','PO','JS','IB','FR','CN','HX','TK','RR']){
   await open(id);if(id==='JS')await p.waitForFunction(()=>JSON.parse(render_game_to_text()).photoReady);
   await p.locator('canvas').screenshot({path:`${root}/docs/game-design/research/competitors/screenshots/deep-dive/${id}.png`});
   await p.screenshot({path:`/tmp/deep-${id}-390.png`,fullPage:true});
   const initial=(await state()).state;await click('watch');let guard=0;
   while(!(await state()).complete&&guard++<10)await click('watch');check((await state()).complete,id+' demo does not finish');
   await click('reset');check(JSON.stringify((await state()).state)===JSON.stringify(initial),id+' demonstration did not restore player state');
   for(const width of [390,320]){
    await p.setViewportSize({width,height:width===320?568:844});
    const geometry=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth,small:[...document.querySelectorAll('button,a,select')].filter(e=>e.getClientRects().length).filter(e=>e.getBoundingClientRect().height<43.9).map(e=>e.id)}));
    check(!geometry.overflow,id+' horizontal overflow');check(!geometry.small.length,id+' small controls '+geometry.small);
    if(width===320)await p.screenshot({path:`/tmp/deep-${id}-320.png`,fullPage:true});
   }
   results.push({id,referenceComplete:true,restore:true,widths:[390,320]});
  }
  await open('UK');const initial=(await state()).state;await click('turn0');check(JSON.stringify((await state()).state)===JSON.stringify(initial),'blocked turn mutated');
  // Real drag frees the seam by taking the long partner to the bag.
  await p.locator('canvas').scrollIntoViewIfNeeded();let s=await state(),v=s.views.find(v=>v.id==='B'),b=await p.locator('canvas').boundingBox(),scale=b.width/360;
  await p.mouse.move(b.x+(v.x+v.u/2)*scale,b.y+(v.y+v.u/2)*scale);await p.mouse.down();await p.mouse.move(b.x+180*scale,b.y+310*scale,{steps:8});await p.mouse.up();
  check(!(await state()).state.placements.B,'drag to bag failed');await click('turn0');await drag('B',1,2);check((await state()).complete,'UK human drag/turn path failed');await click('undo');check(!(await state()).complete,'UK undo failed');
  await open('PO');await drag('B',1,0);await click('turn0');await drag('B',3,1);check((await state()).complete,'PO human shared-cabin path failed');
  await open('JS');await drag(0,1,1);await drag(1,2,1);await drag(0,1,2);s=await state();check(s.state.tiles[1][1]===2,'photo group did not move');await click('undo');check((await state()).state.tiles[1][1]===1,'group undo failed');
  await open('CN');await drag('A',0,0);s=await state();await click('variant');check((await state()).plain,'plain visual mode missing');check(JSON.stringify((await state()).state)===JSON.stringify(s.state),'visual A/B changed puzzle');
  await open('TK');await click('variant');check((await state()).variant,'second outline missing');await click('watch');for(let i=0;i<4;i++)await click('watch');check((await state()).complete,'second outline reference failed');
  await open('RR');await click('turn0');await click('hold0');await click('turn1');await click('turn1');check((await state()).complete,'RR button sequence failed');
  await open('HX');await p.locator('canvas').scrollIntoViewIfNeeded();s=await state();v=s.views.find(v=>v.id==='A');b=await p.locator('canvas').boundingBox();scale=b.width/360;await p.mouse.click(b.x+(v.x+(v.cells[0][0]+.5)*v.u)*scale,b.y+(v.y+(v.cells[0][1]+.5)*v.u)*scale);check(await p.locator('#rotate').isDisabled(),'fixed orientation can rotate');
  check(!errors.length,'page errors: '+errors.join(';'));
  return {results,manualFlows:['UK drag-bag/turn/drag-seat/undo','PO gather/turn/separate','JS merge/group-drag/undo','CN unchanged-state A/B','TK second-outline solve','RR clutch/buttons','HX rotation disabled'],errors};
 }finally{await p.close();}
}
