import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// Load the real browser controller. Stub only its geometry import and DOM/network
// surfaces so delayed HTTP response ordering remains deterministic and isolated.
const source = readFileSync(new URL('../fusion-lab/coop/client.js', import.meta.url), 'utf8')
  .replace(/^import[^\n]+\n/, 'const BOARDS=[[[0,0]],[[0,0]]],shape=()=>[[0,0]],preview=s=>({state:s}),filled=()=>false;\n');
function fixture() {
  const elements = new Map(), saved = new Map(), requests = [];
  const ctx = new Proxy({}, { get: (_, k) => k === 'measureText' ? () => ({actualBoundingBoxAscent:10,actualBoundingBoxDescent:2}) : () => {} });
  const element = id => {
    if (!elements.has(id)) elements.set(id, { value: '', hidden: false, disabled: false, textContent: '',
      getContext: () => ctx, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 600 }) });
    return elements.get(id);
  };
  const makeRoom = (id, phase = 'waiting') => ({ id, token: 'token-' + id, revision: phase === 'closed' ? 2 : 1,
    round: 0, phase, startAt: null, now: Date.now(), winner: null, reason: '', seat: 0, ready: false,
    seq: phase === 'closed' ? 1 : 0, finishedAt: null, state: { pieces: [] }, requests: {}, history: 0, proposal: null, other: null });
  let created = 0;
  const response = (data, status = 200) => ({ ok: status < 400, status, json: async () => structuredClone(data) });
  const sandbox = { console, Date, Math, JSON, URLSearchParams, setInterval() {},
    sessionStorage: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) },
    location: { search: '', origin: 'http://localhost', pathname: '/demo/fusion-lab/coop/' },
    document: { getElementById: element, fonts: { ready: { then() {} } }, addEventListener() {} }, window: {},
    fetch: async (url, options) => {
      if (options.method === 'GET') return new Promise(resolve => requests.push({ url, resolve: (data, status) => resolve(response(data, status)) }));
      if (url === '/api/rooms') return response(makeRoom(++created === 1 ? 'ABC123' : 'DEF456'));
      return response(makeRoom(url.split('/')[3], 'closed'));
    },
  };
  vm.createContext(sandbox); vm.runInContext(source, sandbox);
  return { element, saved, requests, makeRoom, run: code => vm.runInContext(code, sandbox),
    snapshot: () => JSON.parse(vm.runInContext('JSON.stringify({identity,state})', sandbox)) };
}

test('late poll after successful leave cannot revive old state or hide the lobby', async () => {
  const f = fixture(); await f.run('enter(false)');
  const oldPoll = f.run('refresh()'); assert.equal(f.requests.length, 1);
  await f.run("command({type:'leave'})");
  assert.equal(f.snapshot().identity, null); assert.equal(f.snapshot().state, null);
  f.requests[0].resolve(f.makeRoom('ABC123')); await oldPoll;
  assert.deepEqual(f.snapshot(), { identity: null, state: null });
  assert.equal(f.element('lobby').hidden, false); assert.equal(f.element('create').disabled, false);
  assert.equal(f.element('join').disabled, false); assert.equal(f.saved.size, 0);
});

test('late successful poll from an old seat cannot replace a newly created room', async () => {
  const f = fixture(); await f.run('enter(false)'); const oldPoll = f.run('refresh()');
  await f.run("command({type:'leave'})"); await f.run('enter(false)');
  const current = f.snapshot(); assert.equal(current.identity.id, 'DEF456');
  f.requests[0].resolve(f.makeRoom('ABC123')); await oldPoll;
  assert.deepEqual(f.snapshot(), current); assert.equal(f.element('room-code').textContent, '共建 DEF456');
  assert.equal(JSON.parse([...f.saved.values()][0]).id, 'DEF456');
});

test('late expired-room error from an old poll cannot clear a new seat or its saved identity', async () => {
  const f = fixture(); await f.run('enter(false)'); const oldPoll = f.run('refresh()');
  await f.run("command({type:'leave'})"); await f.run('enter(false)');
  const current = f.snapshot();
  f.requests[0].resolve({ error: '房间已结束。' }, 404); await oldPoll;
  assert.deepEqual(f.snapshot(), current); assert.equal(f.element('lobby').hidden, true);
  assert.equal(JSON.parse([...f.saved.values()][0]).id, 'DEF456');
});
