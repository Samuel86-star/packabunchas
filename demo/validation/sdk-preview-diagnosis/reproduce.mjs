// Parse only: never execute the captured DevTools injection.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source=readFileSync(new URL('./injected-console-5.js',import.meta.url),'utf8');
assert.throws(()=>new vm.Script(source),error=>error instanceof SyntaxError&&error.message.includes('missing ) after argument list'));
const escaped=source.replaceAll('`wx.getDeviceInfo()`','\\`wx.getDeviceInfo()\\`');
assert.notEqual(source,escaped);
assert.doesNotThrow(()=>new vm.Script(escaped));
console.log('PASS: captured script fails with the observed SyntaxError; escaping only announcement backticks makes it parse. No script executed.');
