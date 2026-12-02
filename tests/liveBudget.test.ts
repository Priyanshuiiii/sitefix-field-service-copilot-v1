import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,writeFileSync,rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { boundLiveRequest,budgetedFetch,wavDuration,speechBound } from '../src/liveBudget.js';
import { settings } from '../src/config.js';
const prices={'gpt-5.4-mini':{input:.75,output:4.5}};
const request={model:'gpt-5.4-mini',input:'Red LOS light'};
test('photo budget rejects hidden context, remote images, hosted tools and unknown models',()=>{
 for(const body of [{...request,previous_response_id:'old'},{...request,tools:[{type:'web_search'}]},{...request,model:'unknown'},{...request,input:[{type:'input_image',image_url:'https://example.com/image.jpg'}]}])assert.throws(()=>boundLiveRequest(body,prices));
 const bounded=boundLiveRequest({...request,max_output_tokens:99999},prices);assert.equal(bounded.body.max_output_tokens,1200);assert.ok(bounded.reservation>0);
});
test('photo budget refuses overspending before networking and retains failed-call reservations',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'sitefix-budget-'));const file=path.join(dir,'budget.json');const old=settings.prices;settings.prices=prices;
 let calls=0;const upstream:typeof fetch=async()=>{calls++;throw Error('unknown network result');};
 const options={method:'POST',body:JSON.stringify(request)};
 try{
  writeFileSync(file,JSON.stringify({limitUsd:1.8,priorEstimatedUsd:1.7999,reservedUsd:0}));
  await assert.rejects(()=>budgetedFetch(file,upstream)('https://api.openai.com/v1/responses',options),/exhausted/);assert.equal(calls,0);
  writeFileSync(file,JSON.stringify({limitUsd:1.8,priorEstimatedUsd:.08,reservedUsd:.6}));
  await assert.rejects(()=>budgetedFetch(file,upstream)('https://api.openai.com/v1/responses',options),/network/);
  const ledger=JSON.parse(readFileSync(file,'utf8'));assert.ok(ledger.reservedUsd>.6);assert.equal(ledger.priorEstimatedUsd,.08);assert.equal(calls,1);
 }finally{settings.prices=old;rmSync(dir,{recursive:true,force:true});}
});
test('photo budget settles recorded usage and refuses simultaneous requests',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'sitefix-budget-'));const file=path.join(dir,'budget.json');const old=settings.prices;settings.prices=prices;
 writeFileSync(file,JSON.stringify({limitUsd:1.8,priorEstimatedUsd:.08,reservedUsd:.6}));
 let release!:()=>void;const wait=new Promise<void>(resolve=>release=resolve);
 const upstream:typeof fetch=async()=>{await wait;return Response.json({id:'fixture',usage:{input_tokens:100,output_tokens:20}});};
 const f=budgetedFetch(file,upstream),options={method:'POST',body:JSON.stringify(request)};
 try{
  const first=f('https://api.openai.com/v1/responses',options);
  await assert.rejects(()=>f('https://api.openai.com/v1/responses',options),/EEXIST/);release();await first;
  const ledger=JSON.parse(readFileSync(file,'utf8'));assert.ok(Math.abs(ledger.reservedUsd-.6)<1e-9);assert.ok(ledger.priorEstimatedUsd>.08);assert.equal(ledger.applicationReservations[0].reconciled,true);
  await assert.rejects(()=>f('https://api.openai.com/v1/audio/speech',options),/Unsupported|unbounded|Speech/);
 }finally{release();settings.prices=old;rmSync(dir,{recursive:true,force:true});}
});

test('audio guard checks real PCM duration and rejects forged/truncated WAV and expensive models',()=>{
 const b=Buffer.alloc(44+32000);b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVE',8);b.write('fmt ',12);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(32000,40);
 assert.equal(wavDuration(b),1);assert.throws(()=>wavDuration(b.subarray(0,100)));const bad=Buffer.from(b);bad.writeUInt32LE(1,28);assert.throws(()=>wavDuration(bad));
 assert.throws(()=>speechBound({model:'gpt-4o-mini-tts',input:'x'}));assert.throws(()=>speechBound({model:'tts-1',input:'x'.repeat(2501)}));assert.ok(speechBound({model:'tts-1',input:'Read SOP-FIB-01, step 1'})>0);
});
