'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {injectedSaveWarnings}=require('./qa-warnings.cjs');
const message='WARNING: Signal save failed; progress was not confirmed.';
const stack='   at: push_warning (core/variant/variant_utility.cpp:1033)';
const failure=message=>({event:'save_sync_failed',payload:{path:'signal-weaving.s01.cfg',message}});
test('only the precise injected refusal permits one warning and its following stack',()=>{
 const c=injectedSaveWarnings(true);
 assert.equal(c.accept(message),false);assert.equal(c.accept(stack),false);
 c.observe(failure('disk full'));assert.equal(c.accept(message),false);
 c.observe(failure('Error: QA checkpoint refusal'));
 assert.equal(c.accept('WARNING: unrelated'),false);
 assert.equal(c.accept(message),true);assert.equal(c.accept(stack),true);
 assert.equal(c.accept(stack),false);assert.equal(c.accept(message),false);
 assert.deepEqual(c.counts,{pending:0,matched:1});
});
test('non QA runs cannot allow injected save warnings',()=>{
 const c=injectedSaveWarnings(false);c.observe(failure('Error: QA receipt refusal'));
 assert.equal(c.accept(message),false);assert.equal(c.accept(stack),false);
});
