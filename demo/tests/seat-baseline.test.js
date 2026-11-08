import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {validLayout,complete} from '../core.js';
import {decodeSave,continuationLevel} from '../storage.js';

const fixture=JSON.parse(readFileSync(new URL('./fixtures/seat-baseline.json',import.meta.url),'utf8'));

function canonicalBaseline(){
  const levels=catalog.levels.slice(0,60).map(level=>{
    const {id,version,chapterId,board,pieces,solution,width,height,initialPlacements,initialHeldCabin,clutch,cabin,cabins,challenge,seatGoals,hintPolicy}=level;
    return {id,version,chapterId,board,pieces,solution,width,height,...(initialPlacements?{initialPlacements}:{}),...(initialHeldCabin!==undefined?{initialHeldCabin}:{}),...(clutch?{clutch}:{}),...(cabin?{cabin}:{}),...(cabins?{cabins}:{}),...(challenge?{challenge}:{}),...(seatGoals?{seatGoals}:{}),...(hintPolicy?{hintPolicy}:{})};
  });
  const chapters=catalog.chapters.slice(0,6).map(({id,start,end,availableEnd,milestones,postcardAvailable,postcardArt})=>({id,start,end,availableEnd,milestones,postcardAvailable,postcardArt}));
  const ruleConfig={seatGoalsDefault:[],seatGoalLimit:1,seatTargetAnchor:'any-occupied-cell',legacyHintPolicy:'chapter-specific',saveSchema:1,levelCount:60};
  return {json:JSON.stringify({levels,chapters,ruleConfig}),levels,chapters,ruleConfig};
}


test('frozen 1–60 campaign digest and summary include recipe and compatibility rules',()=>{
  const {json,levels,chapters,ruleConfig}=canonicalBaseline(),summary=fixture.baseline.summary;
  assert.equal(catalog.levels.length,fixture.baseline.levelCount,'formal catalog remains at the existing 60 levels');
  assert.equal(catalog.chapters.length,fixture.baseline.chapterCount);
  assert.deepEqual(chapters.map(ch=>[ch.start,ch.end]),summary.chapterRanges);
  assert.equal(levels.reduce((n,l)=>n+l.board.length,0),summary.boardCells);
  assert.equal(levels.reduce((n,l)=>n+l.pieces.length,0),summary.pieces);
  assert.deepEqual(levels.filter(l=>l.challenge).map(l=>l.id),summary.challengeLevels);
  assert.equal(levels.filter(l=>l.seatGoals?.length).length,summary.levelsWithSeatGoals);
  assert.deepEqual({seatGoalsDefault:ruleConfig.seatGoalsDefault,seatGoalLimit:ruleConfig.seatGoalLimit,seatTargetAnchor:ruleConfig.seatTargetAnchor,legacyHintPolicy:ruleConfig.legacyHintPolicy,saveSchema:ruleConfig.saveSchema},summary.ruleConfig);
  assert.equal(createHash('sha256').update(json).digest('hex'),fixture.baseline.sha256,'any recipe, piece, placement, challenge, or chapter contract change requires an intentional baseline update');
});

test('legacy fully-cleared saves retain replay, reward handoff, and continuation behavior after readback',()=>{
  for(const scenario of fixture.legacySaveScenarios){
    const original=scenario.rawSave,{save,recovered}=decodeSave(JSON.stringify(original),catalog);
    assert.equal(original.schema,1,scenario.name+' is a frozen schema 1 payload');
    assert.equal(recovered,false,scenario.name);
    assert.deepEqual(save.cleared,original.cleared,scenario.name+' keeps all cleared levels');
    assert.deepEqual(save.independent,original.independent,scenario.name+' keeps independent clears');
    assert.deepEqual(save.hintUsed,original.hintUsed,scenario.name+' keeps hint history');
    assert.equal(save.sound,original.sound,scenario.name+' keeps sound option');
    assert.equal(save.music,original.music,scenario.name+' keeps music option');
    assert.equal(save.reducedMotion,original.reducedMotion,scenario.name+' keeps motion option');
    assert.deepEqual(save.pendingResult,original.pendingResult,scenario.name+' keeps a valid pending result stage');
    if(original.current){
      assert.equal(save.current.levelId,original.current.levelId,scenario.name+' retains its current level');
      assert.deepEqual(save.current.placements,original.current.placements,scenario.name+' reads back saved placements');
      assert.deepEqual(save.current.rotations,original.current.rotations,scenario.name+' reads back saved rotations');
      assert.deepEqual(save.current.history,original.current.history,scenario.name+' reads back undo history');
      assert.equal(save.current.assisted,original.current.assisted,scenario.name+' retains assisted status');
      if(original.current.hint)assert.equal(save.current.hint?.id,original.current.hint.id,scenario.name+' retains the revealed hint');
      assert(validLayout(catalog.levels.find(l=>l.id===save.current.levelId),save.current.placements));
      if(complete(catalog.levels.find(l=>l.id===save.current.levelId),original.current.placements))assert(complete(catalog.levels.find(l=>l.id===save.current.levelId),save.current.placements));
    }else assert.equal(save.current,null,scenario.name+' does not invent an attempt');
    assert.equal(continuationLevel(save,catalog),scenario.continuation,scenario.name+' routes to the saved play destination');
  }
});
