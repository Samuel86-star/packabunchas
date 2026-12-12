'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { prepareEntropy } = require('../entropy');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  const requests=[], reports=[];
  const wx={getUserCryptoManager:()=>({getRandomValues(options){requests.push(options);}})};
  function supply(value=7) {
    const request=requests.shift();
    const bytes=new Uint8Array(request.length).fill(value);
    request.success({randomValues:bytes.buffer});
    return bytes;
  }
  return {wx,requests,reports,supply,report:(...args)=>reports.push(args)};
}
test('consumed bytes are erased, asynchronous refills are single flight and no bytes are reused', async () => {
  const f=fixture();const pending=prepareEntropy(f.wx,null,f.report);const initial=f.supply(7);
  const {crypto}=await pending;
  const target=new Uint8Array(32770);crypto.getRandomValues(target.subarray(1,32769));
  assert.equal(target[0],0);assert.equal(target.at(-1),0);
  assert(target.subarray(1,-1).every(x=>x===7));assert(initial.subarray(32768).every(x=>x===0));
  assert.equal(f.requests.length,1);
  crypto.getRandomValues(new Uint8Array(32768));assert(initial.every(x=>x===0));
  assert.throws(()=>crypto.getRandomValues(new Uint8Array(1)),/exhausted/);
  assert.equal(f.requests.length,1);
  const fresh=f.supply(19);await tick();assert(fresh.every(x=>x===0));
  const next=new Uint8Array(32768);crypto.getRandomValues(next);assert(next.every(x=>x===19));
  assert.equal(f.requests.length,1);f.supply(23);await tick();
  assert.equal(f.reports.filter(x=>x[0]==='engine_entropy_used').length,1);
});
test('refill failure is reported, exhaustion fails closed, and the next read can retry',async()=>{
  const f=fixture();const p=prepareEntropy(f.wx,null,f.report);f.supply();const {crypto}=await p;
  crypto.getRandomValues(new Uint8Array(65536));f.requests.shift().fail({errMsg:'denied'});await tick();
  assert.match(f.reports.at(-1)[1].message,/denied/);
  assert.throws(()=>crypto.getRandomValues(new Uint8Array(1)),/exhausted/);
  f.supply(31);await tick();const b=new Uint8Array(1);crypto.getRandomValues(b);assert.equal(b[0],31);
});
test('invalid views cannot consume entropy and native Web Crypto remains preferred',async()=>{
  const f=fixture();const p=prepareEntropy(f.wx,null,f.report);f.supply();const {crypto}=await p;
  for(const value of [{},new Float32Array(1),new DataView(new ArrayBuffer(4)),new Uint8Array(65537)])
    assert.throws(()=>crypto.getRandomValues(value),/invalid/);
  const native={getRandomValues(v){v.fill(42);return v;}};
  assert.equal((await prepareEntropy(f.wx,native,f.report)).crypto,native);assert.equal(f.requests.length,0);
});
test('invalid and timed out responses are exposed; late entropy is erased',async()=>{
  const f=fixture();const invalid=prepareEntropy(f.wx,null,f.report);const wrong=new Uint8Array([9]);
  f.requests.shift().success({randomValues:wrong.buffer});
  assert.equal(await invalid,null);assert.equal(wrong[0],0);assert.match(f.reports.at(-1)[1].message,/length mismatch/);
  const timeout=prepareEntropy(f.wx,null,f.report,5);assert.equal(await timeout,null);
  const late=f.supply();assert(late.every(x=>x===0));assert.match(f.reports.at(-1)[1].message,/timed out/);
});
