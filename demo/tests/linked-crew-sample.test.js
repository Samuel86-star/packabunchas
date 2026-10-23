import test from 'node:test';
import assert from 'node:assert/strict';
import {orient} from '../core.js';

const piece={color:['#cdbbff','#9173ce'],cells:[[0,0],[1,0],[0,1],[0,2]]};
test('only the purple L receives material art, independently of cell ordering',async()=>{
 const {sampleOrientation}=await import('../crew-l-sample.js');
 for(let r=0;r<4;r++)assert.equal(sampleOrientation(piece,orient(piece.cells,r).reverse()),r);
 assert.equal(sampleOrientation({color:['#ffffff']},piece.cells),-1);
 assert.equal(sampleOrientation(piece,[[0,0],[1,0],[0,1],[1,1]]),-1);
});

test('missing material keeps the fallback available and retries only failed poses',async()=>{
 const m=await import('../crew-l-sample.js?loading-test');
 const images=[];let redraws=0;
 const create=()=>{const im={};images.push(im);return im;};
 assert.equal(m.paintCrewSample({},piece,piece.cells,[],31,{}),false);
 m.loadCrewSample(()=>redraws++,create);m.loadCrewSample(()=>redraws++,create);
 assert.equal(images.length,4,'pending requests must not be duplicated');
 images[0].onload();images[1].onload();images[2].onload();
 const warn=console.warn;try{console.warn=()=>{};images[3].onerror();}finally{console.warn=warn;}
 assert.equal(m.crewSampleReady(),false);
 assert.equal(m.paintCrewSample({},piece,orient(piece.cells,3),[],31,{}),false);
 m.loadCrewSample(()=>redraws++,create);assert.equal(images.length,5);
 images[4].onload();assert.equal(m.crewSampleReady(),true);assert.equal(redraws,5);
 m.loadCrewSample(()=>redraws++,create);assert.equal(images.length,5);
});
