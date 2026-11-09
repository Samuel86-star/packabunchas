import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PRODUCTION_CAMPAIGN as catalog} from '../production-campaign.js';
import {newAttempt,validLayout,validCabinState,complete} from '../core.js';
import {applyLinkedStep} from '../linked-hint.js';
import {decodeSave,freshSave,continuationLevel} from '../storage.js';

const transferReferences=JSON.parse(readFileSync(new URL('./fixtures/levels-51-60.json',import.meta.url),'utf8')).candidates;
const fixture=JSON.parse(readFileSync(new URL('./fixtures/seat-baseline.json',import.meta.url),'utf8'));

function canonicalBaseline(){
  const levels=catalog.levels.slice(0,60).map(level=>{
    const {id,version,chapterId,board,pieces,solution,width,height,initialPlacements,initialHeldCabin,clutch,gears,cabin,cabins,challenge,seatGoals,hintPolicy}=level;
    return {id,version,chapterId,board,pieces,solution,width,height,...(initialPlacements?{initialPlacements}:{}),...(initialHeldCabin!==undefined?{initialHeldCabin}:{}),...(clutch?{clutch}:{}),...(gears?{gears}:{}),...(cabin?{cabin}:{}),...(cabins?{cabins}:{}),...(challenge?{challenge}:{}),...(seatGoals?{seatGoals}:{}),...(hintPolicy?{hintPolicy}:{})};
  });
  const chapters=catalog.chapters.slice(0,6).map(({id,start,end,availableEnd,milestones,postcardAvailable,postcardArt})=>({id,start,end,availableEnd,milestones,postcardAvailable,postcardArt}));
  // These defaults are part of the compatibility contract for old level data.
  const ruleConfig={seatGoalsDefault:[],seatGoalLimit:1,seatTargetAnchor:'any-occupied-cell',legacyHintPolicy:'chapter-specific',saveSchema:1,levelCount:60};
  return {json:JSON.stringify({levels,chapters,ruleConfig}),levels,chapters,ruleConfig};
}

function oldSave(scenario){
  const save=freshSave(catalog);
  for(let id=1;id<=scenario.clearedThrough;id++)save.cleared[id]=save.independent[id]=true;
  if(scenario.currentLevel!==null){
    const level=catalog.levels.find(item=>item.id===scenario.currentLevel),attempt=newAttempt(level);
    if(!scenario.currentIncomplete){
      // Linked chapters carry cabin turn/hold state. Replay the existing legal
      // reference, never fabricate a terminal placement with initial mechanics.
      const reference=transferReferences.find(item=>item.id===level.id);
      assert(reference,`L${level.id} needs an existing legal reference route`);
      for(const step of reference.referenceSteps){
        assert(applyLinkedStep(level,attempt,step),`L${level.id}: ${JSON.stringify(step)}`);
        assert(validLayout(level,attempt.placements));assert(validCabinState(level,attempt));
      }
      assert(complete(level,attempt.placements));
    }
    save.current=attempt;
  }
  save.pendingResult=scenario.pending&&structuredClone(scenario.pending);
  // Existing cumulative hint evidence and player options must survive too.
  save.hintUsed={'48:1':true};save.sound=false;save.music=true;save.reducedMotion=true;
  return save;
}

test('frozen 1–60 campaign digest and summary include recipe and compatibility rules',()=>{
  const {json,levels,chapters,ruleConfig}=canonicalBaseline(),summary=fixture.baseline.summary;
  // Input hashes anchor the rebaselined projection to reviewed committed data.
  // They expose which source changed instead of accepting an opaque new digest.
  for(const [path,sha256] of Object.entries(fixture.baseline.sourceFiles)){
    assert.equal(createHash('sha256').update(readFileSync(new URL('../'+path,import.meta.url))).digest('hex'),sha256,path+' changed since the reviewed source revision');
  }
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
    const original=oldSave(scenario),{save,recovered}=decodeSave(JSON.stringify(original),catalog);
    assert.equal(recovered,false,scenario.name);
    assert.deepEqual(save.cleared,original.cleared,scenario.name+' keeps all cleared levels');
    assert.deepEqual(save.independent,original.independent,scenario.name+' keeps independent clears');
    assert.deepEqual(save.hintUsed,original.hintUsed,scenario.name+' keeps hint history');
    assert.equal(save.sound,original.sound,scenario.name+' keeps sound option');
    assert.equal(save.music,original.music,scenario.name+' keeps music option');
    assert.equal(save.reducedMotion,original.reducedMotion,scenario.name+' keeps motion option');
    assert.deepEqual(save.pendingResult,scenario.expectedPending??original.pendingResult,scenario.name+' keeps valid stages and normalizes unsupported final-stage values');
    if(original.current){
      assert.deepEqual(save.current,original.current,scenario.name+' reads back the complete old attempt');
      assert(validLayout(catalog.levels.find(l=>l.id===save.current.levelId),save.current.placements));
      assert(validCabinState(catalog.levels.find(l=>l.id===save.current.levelId),save.current));
      if(!scenario.currentIncomplete)assert(complete(catalog.levels.find(l=>l.id===save.current.levelId),save.current.placements));
    }else assert.equal(save.current,null,scenario.name+' does not invent an attempt');
    assert.equal(continuationLevel(save,catalog),scenario.continuation,scenario.name+' routes to the saved play destination');
  }
});
