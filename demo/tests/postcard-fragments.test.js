import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,CHAPTERS,postcardProgress} from '../levels.js';
import {freshSave,decodeSave,settle} from '../storage.js';
import {newAttempt} from '../core.js';

test('only first completion at 3, 6, 9 and 12 increases the Mint fragment collection',()=>{
  const save=freshSave();
  for(const level of LEVELS){
    const a=newAttempt(level);a.placements=structuredClone(level.solution);a.assisted=true;
    for(const [id,pose] of Object.entries(a.placements))a.rotations[id]=pose.r;
    assert(settle(save,level,a).first);
    assert.equal(postcardProgress(save).count,Math.min(4,Math.floor(level.id/3)));
    assert.equal(settle(save,level,a).first,false);
    assert.equal(postcardProgress(save).count,Math.min(4,Math.floor(level.id/3)));
    assert.deepEqual(postcardProgress(decodeSave(JSON.stringify(save)).save),postcardProgress(save));
    for(const ch of CHAPTERS){
      const progress=postcardProgress(save,ch.id);
      assert.equal(progress.count,ch.milestones.filter(id=>id<=level.id).length);
      assert.equal(progress.complete,level.id>=ch.end);
      assert.deepEqual(postcardProgress(decodeSave(JSON.stringify(save)).save,ch.id),progress);
    }
  }
  assert(postcardProgress(save).complete);assert.equal(postcardProgress(save).nextLevel,null);
});

test('unfinished or invalid attempts cannot award fragments',()=>{
  const save=freshSave(),level=LEVELS[2];
  assert.equal(settle(save,level,newAttempt(level)),null);assert.equal(postcardProgress(save).count,0);
});

test('legacy saves gain their earned pieces without changing progress or needing migration fields',()=>{
  for(const n of [0,2,3,5,6,8,9,11,12,18,21,24,27,30]){
    const old={schema:1,cleared:Object.fromEntries(Array.from({length:n},(_,i)=>[i+1,true]))};
    const {save,recovered}=decodeSave(JSON.stringify(old)),p=postcardProgress(save);
    assert.equal(recovered,false);assert.deepEqual(save.cleared,old.cleared);
    assert.equal(p.count,Math.min(4,Math.floor(n/3)));assert.equal(p.complete,n>=12);
    assert.equal(p.nextLevel,n>=12?null:(Math.floor(n/3)+1)*3);
  }
  const partial=postcardProgress({cleared:{6:true,9:'true'}});
  assert.deepEqual(partial.collected,[6]);assert.equal(partial.nextLevel,3);
  const fourOnly=postcardProgress({cleared:{3:true,6:true,9:true,12:true}});
  assert.equal(fourOnly.count,4);assert.equal(fourOnly.complete,false,'full postcard still requires the chapter');
});

test('chapter travel checkpoints survive reload but invalid milestones cannot restore travel',()=>{
  for(const end of [12,24,30])for(const stage of ['postcard','travel','route']){
    const save=freshSave();for(let i=1;i<=end;i++)save.cleared[i]=true;
    save.pendingResult={levelId:end,first:true,independent:true,stage};
    assert.equal(decodeSave(JSON.stringify(save)).save.pendingResult.stage,end===30&&stage!=='postcard'?undefined:stage);
    save.pendingResult.levelId=6;assert.equal(decodeSave(JSON.stringify(save)).save.pendingResult.stage,undefined);
  }
});

test('chapter companion stays unread until seen, with no retroactive badges on legacy saves',()=>{
  const save=freshSave(),level=LEVELS[11],a=newAttempt(level);a.placements=structuredClone(level.solution);
  settle(save,level,a);assert.equal(save.unreadFriends[12],true);delete save.unreadFriends[12];settle(save,level,a);assert.deepEqual(save.unreadFriends,{});
  const raw={schema:1,cleared:{12:true},unreadFriends:{12:true,16:true,999:true}};
  assert.deepEqual(decodeSave(JSON.stringify(raw)).save.unreadFriends,{12:true});delete raw.unreadFriends;
  assert.deepEqual(decodeSave(JSON.stringify(raw)).save.unreadFriends,{});
});
