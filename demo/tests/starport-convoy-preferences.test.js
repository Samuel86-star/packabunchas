import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreferences} from '../starport-convoy/preferences.js';
import {createAudio} from '../starport-convoy/audio.js';

const preferenceKey = 'packabunchas-starport-convoy:preferences:1';
const gameKey = 'packabunchas-starport-convoy:1';
function memory(entries = {}) {
  const values = new Map(Object.entries(entries));
  return { getItem: key => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, value), values };
}

test('defaults are isolated, honor reduced motion and are not written until a setting changes', () => {
  const store = memory({[gameKey]:'original board'});
  const prefs = createPreferences(store, undefined, {reducedMotion:true});
  assert.deepEqual(prefs.data, {sound:true,music:false,reducedMotion:true,introSeen:false});
  assert.equal(store.values.has(preferenceKey), false);
  prefs.data.music = true;
  assert.equal(prefs.data.music, false);
  assert.equal(prefs.set('music', true), true);
  assert.equal(store.getItem(gameKey), 'original board');
  assert.deepEqual(createPreferences(store).data, {sound:true,music:true,reducedMotion:true,introSeen:false});
});

test('partial valid settings load, unknown fields never enter state and invalid writes are rejected', () => {
  const raw = JSON.stringify({sound:false, mystery:'ignored'}), store = memory({[preferenceKey]:raw});
  const prefs = createPreferences(store);
  assert.deepEqual(prefs.data, {sound:false,music:false,reducedMotion:false,introSeen:false});
  for (const [name,value] of [['sound','true'],['mystery',true],['__proto__',true]]) assert.equal(prefs.set(name,value), false);
  assert.equal(store.getItem(preferenceKey), raw);
  assert.equal(prefs.set('introSeen', true), true);
  assert.equal(Object.hasOwn(JSON.parse(store.getItem(preferenceKey)), 'mystery'), false);
});

test('damaged preferences remain untouched until explicit set; board save is never modified', () => {
  for (const raw of ['', '{bad', 'null', '[]', '{"music":"yes"}']) {
    const store = memory({[preferenceKey]:raw,[gameKey]:'valuable board'});
    const prefs = createPreferences(store);
    assert.match(prefs.issue,/无法读取/);
    assert.equal(store.getItem(preferenceKey),raw);
    assert.equal(prefs.set('music',true),true);
    assert.equal(prefs.issue,'');
    assert.equal(createPreferences(store).data.music,true);
    assert.equal(store.getItem(gameKey),'valuable board');
  }
});

test('read and quota failures remain visible; a failed write retains the in-memory choice', () => {
  const store = {getItem(){throw Error('denied')},setItem(){throw Error('quota')}};
  const prefs = createPreferences(store);
  assert.match(prefs.issue,/无法读取/);
  assert.equal(prefs.set('sound',false),false);
  assert.equal(prefs.data.sound,false);
  assert.match(prefs.issue,/未能保存/);
});

test('audio is lazy, handles missing platform support and remains harmless after disposal', async () => {
  const prior = globalThis.AudioContext, priorWebkit = globalThis.webkitAudioContext;
  delete globalThis.AudioContext; delete globalThis.webkitAudioContext;
  try {
    const audio = createAudio();
    assert.equal(audio.status,'locked');
    audio.play('place'); audio.setOptions({music:true}); audio.resume();
    await audio.unlock();
    assert.equal(audio.status,'unavailable');
    audio.suspend(); audio.dispose(); audio.play('arrival'); await audio.unlock();
    assert.equal(audio.status,'closed');
  } finally {
    if (prior === undefined) delete globalThis.AudioContext; else globalThis.AudioContext = prior;
    if (priorWebkit === undefined) delete globalThis.webkitAudioContext; else globalThis.webkitAudioContext = priorWebkit;
  }
});

test('audio honors unlock, mute, background suspension and cleanup', async () => {
  const prior = globalThis.AudioContext, oldSetTimeout = globalThis.setTimeout, oldClearTimeout = globalThis.clearTimeout;
  let created = 0, oscillators = 0, disconnected = 0, activeTimers = new Set(), nextTimer = 0;
  class FakeAudioContext {
    constructor(){created++;this.state='running';this.currentTime=0;this.destination={};}
    createGain(){return {gain:{value:1,setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){disconnected++}};}
    createOscillator(){oscillators++;return {frequency:{setValueAtTime(){}},connect(){},disconnect(){disconnected++},start(){},stop(){this.onended()}};}
    async resume(){this.state='running';}
    async suspend(){this.state='suspended';}
    async close(){this.state='closed';}
  }
  globalThis.AudioContext = FakeAudioContext;
  globalThis.setTimeout = () => {const id=++nextTimer;activeTimers.add(id);return id;};
  globalThis.clearTimeout = id => activeTimers.delete(id);
  try {
    const audio = createAudio();
    audio.play('place'); assert.equal(created,0);
    await audio.unlock(); assert.equal(audio.status,'ready');
    audio.play('place'); assert.equal(oscillators,1); assert.ok(disconnected>=2);
    audio.setOptions({sound:false,music:true}); assert.equal(oscillators,4); assert.equal(activeTimers.size,1);
    audio.play('arrival'); assert.equal(oscillators,4);
    audio.suspend(); assert.equal(audio.status,'suspended'); assert.equal(activeTimers.size,0);
    audio.play('place'); assert.equal(oscillators,4);
    audio.resume(); await Promise.resolve();
    assert.equal(audio.status,'ready'); assert.equal(activeTimers.size,1);
    audio.setOptions({music:false}); assert.equal(activeTimers.size,0);
    audio.dispose(); assert.equal(audio.status,'closed');
  } finally {
    if (prior === undefined) delete globalThis.AudioContext; else globalThis.AudioContext=prior;
    globalThis.setTimeout=oldSetTimeout; globalThis.clearTimeout=oldClearTimeout;
  }
});

test('automatic tutorial completion does not overwrite damaged preferences without an explicit choice',()=>{
 const store=memory({[preferenceKey]:'{bad'}),prefs=createPreferences(store);
 assert.equal(prefs.set('introSeen',true,{automatic:true}),false);
 assert.equal(prefs.data.introSeen,true);
 assert.equal(store.getItem(preferenceKey),'{bad');
 assert.match(prefs.issue,/无法读取/);
 assert.equal(prefs.set('music',true),true);
 assert.equal(JSON.parse(store.getItem(preferenceKey)).introSeen,true);
 assert.equal(prefs.issue,'');
});
